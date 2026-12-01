import { type ReactNode, useState } from "react"
import type { SystemCopy } from "~/business/cms/system-copy"
import type { SystemCopyPage } from "~/business/cms/system-copy-pages"
import type { LoadedSystemCopy } from "~/business/cms/system-copy.server"
import { LiveSystemCopySlot } from "./live-system-copy-slot"

type KeyOf<Page extends SystemCopyPage> = Extract<
  keyof Page["fallback"],
  string
>

// The page's texts, following the draft live inside the Studio's Presentation
// tool. Render `live` anywhere in the page: it draws nothing.
export function useSystemCopy<Page extends SystemCopyPage>(
  page: Page,
  loaded: LoadedSystemCopy<KeyOf<Page>>,
): { copy: SystemCopy<KeyOf<Page>>; live: ReactNode } {
  const [liveCopy, setLiveCopy] = useState<SystemCopy<KeyOf<Page>> | null>(
    null,
  )

  const live = loaded.live ? (
    <LiveSystemCopySlot
      page={page as SystemCopyPage<KeyOf<Page>>}
      query={loaded.live}
      onCopy={setLiveCopy}
    />
  ) : null

  return { copy: (loaded.live && liveCopy) || loaded.copy, live }
}
