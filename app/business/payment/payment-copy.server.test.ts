import { beforeEach, describe, expect, it, vi } from "vitest"
import { paymentSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadPublishedSystemCopy } from "~/business/cms/system-copy.server"
import { studioCopy } from "~/test/studio-copy"
import { paymentText } from "./payment-copy.server"

vi.mock("~/business/cms/system-copy.server", () => ({
  loadPublishedSystemCopy: vi.fn(),
}))

describe("paymentText", () => {
  beforeEach(() => {
    vi.mocked(loadPublishedSystemCopy).mockResolvedValue(
      studioCopy(paymentSystemCopyPage),
    )
  })

  it("is the published payment text", async () => {
    await expect(paymentText("chargeClosed")).resolves.toBe(
      "Studio: chargeClosed",
    )
    expect(loadPublishedSystemCopy).toHaveBeenCalledWith(paymentSystemCopyPage)
  })
})
