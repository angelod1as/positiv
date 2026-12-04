import type { SystemCopy } from "~/business/cms/system-copy"
import type { SystemCopyPage } from "~/business/cms/system-copy-pages"

// A page's copy as if an Editor had rewritten every text, so a test can tell
// the text the Studio published from the code fallback.
export function studioCopy<Page extends SystemCopyPage>(
  page: Page,
): SystemCopy<Extract<keyof Page["fallback"], string>> {
  return Object.fromEntries(
    Object.keys(page.fields).map((key) => [
      key,
      { format: "plain", text: `Studio: ${key}` },
    ]),
  ) as SystemCopy<Extract<keyof Page["fallback"], string>>
}
