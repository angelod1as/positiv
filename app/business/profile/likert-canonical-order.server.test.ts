import { beforeEach, describe, expect, it, vi } from "vitest"
import { likertScaleCache } from "~/business/cms/likert-scale-cache.server"
import { inCanonicalOrder } from "./likert-canonical-order.server"
import type { LikertSubmission } from "./likert-submissions.server"

const { logger } = vi.hoisted(() => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}))

vi.mock("~/lib/logger/logger.server", () => ({ logger }))

vi.mock("~/business/cms/likert-scale-cache.server", () => ({
  likertScaleCache: { get: vi.fn() },
}))

const answer = (statementKey: string) => ({
  statementKey,
  statementText: `Texto salvo de ${statementKey}`,
  answer: 3,
  comment: null,
})

const submission = (keys: string[]): LikertSubmission => ({
  id: "submission-1",
  profileId: "profile-1",
  submittedAt: new Date("2026-11-18T17:00:00.000Z"),
  beenTo: [],
  nonMonogamySince: null,
  answers: keys.map(answer),
})

const scale = (keys: string[]) => ({
  statements: keys.map((key) => ({ key, text: `Texto de hoje de ${key}` })),
})

const keysOf = (ordered: LikertSubmission) =>
  ordered.answers.map(({ statementKey }) => statementKey)

describe("inCanonicalOrder", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(likertScaleCache.get).mockResolvedValue(scale(["a", "b", "c"]))
  })

  it("orders the answers as the statements stand in the Studio today", async () => {
    const ordered = await inCanonicalOrder(submission(["c", "a", "b"]))

    expect(keysOf(ordered)).toEqual(["a", "b", "c"])
  })

  it("puts removed statements at the end, in the order they were saved", async () => {
    const ordered = await inCanonicalOrder(
      submission(["saiu-2", "c", "saiu-1", "a"]),
    )

    expect(keysOf(ordered)).toEqual(["a", "c", "saiu-2", "saiu-1"])
  })

  it("keeps the text the person read, not today's", async () => {
    const ordered = await inCanonicalOrder(submission(["b", "a"]))

    expect(ordered.answers.map(({ statementText }) => statementText)).toEqual([
      "Texto salvo de a",
      "Texto salvo de b",
    ])
  })

  it("keeps the saved order when no scale is published", async () => {
    vi.mocked(likertScaleCache.get).mockResolvedValue(null)

    const ordered = await inCanonicalOrder(submission(["c", "a", "b"]))

    expect(keysOf(ordered)).toEqual(["c", "a", "b"])
  })

  it("keeps the saved order, and says so in the log, when the scale cannot be read", async () => {
    vi.mocked(likertScaleCache.get).mockRejectedValue(new Error("offline"))

    const ordered = await inCanonicalOrder(submission(["c", "a", "b"]))

    expect(keysOf(ordered)).toEqual(["c", "a", "b"])
    expect(logger.error).toHaveBeenCalled()
  })
})
