import { isDraftModeEnabled } from "./draft-mode.server"
import { SYSTEM_COPY_PAGES, type SystemCopyPage } from "./system-copy-pages"

// The preview screens exist only inside the Studio's Presentation tool: to
// anyone else, signed in or not, they are not there.
export async function assertSystemCopyPreview(request: Request): Promise<void> {
  if (!(await isDraftModeEnabled(request))) {
    throw new Response(null, { status: 404 })
  }
}

export function systemCopyPageBySlug(slug: string | undefined): SystemCopyPage {
  const page = SYSTEM_COPY_PAGES.find((candidate) => candidate.slug === slug)
  if (!page) throw new Response(null, { status: 404 })
  return page
}
