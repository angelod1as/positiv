import { logger } from "~/lib/logger/logger.server"
import { createContentCache } from "./content-cache.server"
import { isDraftModeEnabled } from "./draft-mode.server"
import { type DraftSnapshotQuery, loadDraftQuery } from "./live-loader.server"
import { createSanityClient } from "./sanity-client.server"
import {
  fallbackSystemCopy,
  resolveSystemCopy,
  type SystemCopy,
  systemCopyQuery,
} from "./system-copy"
import type { SystemCopyPage } from "./system-copy-pages"

export const SYSTEM_COPY_TIMEOUT_MS = 2_000

type KeyOf<Page extends SystemCopyPage> = Extract<
  keyof Page["fallback"],
  string
>

type SystemCopyClient = { fetch(query: string): Promise<unknown> }

type SystemCopyCache<Page extends SystemCopyPage> = {
  get(): Promise<SystemCopy<KeyOf<Page>>>
}

export type LoadedSystemCopy<Key extends string> = {
  copy: SystemCopy<Key>
  live: DraftSnapshotQuery | null
}

function logProblems(problems: string[]): void {
  for (const problem of problems) {
    logger.error(`${problem}, using the code copy`)
  }
}

export async function readSystemCopy<Page extends SystemCopyPage>(
  page: Page,
  client: SystemCopyClient = createSanityClient(),
): Promise<SystemCopy<KeyOf<Page>>> {
  const { copy, published, problems } = resolveSystemCopy(
    page,
    await client.fetch(systemCopyQuery(page)),
  )
  // Expected until the migration has created the document: not an incident.
  if (!published) {
    logger.warn(`The ${page.title} system copy is not published, using the code copy`)
  }
  logProblems(problems)
  return copy
}

const caches = new Map<string, SystemCopyCache<SystemCopyPage>>()

function cacheFor<Page extends SystemCopyPage>(
  page: Page,
): SystemCopyCache<Page> {
  let cache = caches.get(page.documentId)
  if (!cache) {
    cache = createContentCache({
      name: `${page.title} system copy`,
      load: () => readSystemCopy(page),
    })
    caches.set(page.documentId, cache)
  }
  return cache as SystemCopyCache<Page>
}

// Never throws and never waits past the timeout: a page whose texts cannot be
// read renders the code copy.
export async function loadPublishedSystemCopy<Page extends SystemCopyPage>(
  page: Page,
  cache: SystemCopyCache<Page> = cacheFor(page),
): Promise<SystemCopy<KeyOf<Page>>> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Sanity took over ${SYSTEM_COPY_TIMEOUT_MS}ms`)),
      SYSTEM_COPY_TIMEOUT_MS,
    )
  })

  try {
    return await Promise.race([cache.get(), timeout])
  } catch (error) {
    logger.error(`Could not load the ${page.title} system copy, using the code copy`, {
      error: error instanceof Error ? error.message : String(error),
    })
    return fallbackSystemCopy(page)
  } finally {
    clearTimeout(timer)
  }
}

// In draft mode — the Studio's Presentation tool — the page reads the draft and
// hands the browser the live query, so an edit shows before it is published.
export async function loadSystemCopy<Page extends SystemCopyPage>(
  page: Page,
  request: Request,
  cache: SystemCopyCache<Page> = cacheFor(page),
): Promise<LoadedSystemCopy<KeyOf<Page>>> {
  if (await isDraftModeEnabled(request)) {
    try {
      const live = await loadDraftQuery(systemCopyQuery(page))
      return { copy: resolveSystemCopy(page, live.initial.data).copy, live }
    } catch (error) {
      logger.error(`Could not load the ${page.title} system copy draft`, {
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return { copy: await loadPublishedSystemCopy(page, cache), live: null }
}
