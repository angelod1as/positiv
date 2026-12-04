import { likertScaleCache } from "~/business/cms/likert-scale-cache.server"
import { logger } from "~/lib/logger/logger.server"
import type { LikertSubmission } from "./likert-submissions.server"

// A sent submission reads in the order the scale stands in the Studio today.
// Statements no longer in it go last, keeping the order they were saved in,
// and without a scale to follow the whole submission keeps that order.
export async function inCanonicalOrder(
  submission: LikertSubmission,
): Promise<LikertSubmission> {
  const scale = await likertScaleCache.get().catch((error: unknown) => {
    logger.error("Failed to read the Likert scale to order the answers", {
      error,
    })
    return null
  })
  if (!scale) return submission

  const places = new Map(scale.statements.map(({ key }, place) => [key, place]))
  const placeOf = (key: string) => places.get(key) ?? places.size

  return {
    ...submission,
    answers: [...submission.answers].sort(
      (one, other) => placeOf(one.statementKey) - placeOf(other.statementKey),
    ),
  }
}
