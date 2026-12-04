import { systemCopyText } from "~/business/cms/system-copy"
import { paymentSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadPublishedSystemCopy } from "~/business/cms/system-copy.server"

type PaymentText = keyof typeof paymentSystemCopyPage.fields

// A sentence of the payment screens as published, or its code fallback, for
// a message the server sends rather than a page renders.
export async function paymentText(key: PaymentText): Promise<string> {
  const copy = await loadPublishedSystemCopy(paymentSystemCopyPage)
  return systemCopyText(copy[key])
}
