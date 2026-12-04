import { systemCopyText } from "~/business/cms/system-copy"
import { authSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadPublishedSystemCopy } from "~/business/cms/system-copy.server"

type AuthText = keyof typeof authSystemCopyPage.fields

// A sentence of the "Entrar e criar conta" texts as published, or its code
// fallback, for a message the server sends rather than a page renders.
export async function authText(key: AuthText): Promise<string> {
  const copy = await loadPublishedSystemCopy(authSystemCopyPage)
  return systemCopyText(copy[key])
}
