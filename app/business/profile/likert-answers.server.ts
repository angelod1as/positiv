import type { z } from "zod"
import type { CommitResult } from "~types/forms/commit.types"
import type { currentProfileSchema } from "~/business/auth/auth-schemas"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { likertScaleCache } from "~/business/cms/likert-scale-cache.server"
import {
  isLikertEnabled,
  isLikertRequired,
} from "~/business/settings/app-settings.server"
import { systemCopyText } from "~/business/cms/system-copy"
import { likertAnswerSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadPublishedSystemCopy } from "~/business/cms/system-copy.server"
import { buildLikertSubmission } from "./build-likert-submission"
import {
  hasAnsweredLikert,
  saveLikertSubmission,
} from "./likert-submissions.server"

type Viewer = Pick<z.infer<typeof currentProfileSchema>, "id" | "permissions">

// Open, the scale reaches whoever has the link; required, it reaches everyone.
// Until then only the admin team, who reads the answers, sees it.
export async function canSeeLikert(
  viewer: Viewer | null | undefined,
): Promise<boolean> {
  if (!viewer) return false
  if (can(viewer, PERMISSIONS.ADMIN_PANEL)) return true
  return (await isLikertEnabled()) || isLikertRequired()
}

export async function showsLikertEntryPoints(): Promise<boolean> {
  return isLikertRequired()
}

// A scale nobody can answer, unpublished or out of reach, must not close every
// application.
export async function mustAnswerLikertBeforeApplying(
  viewer: Viewer,
): Promise<boolean> {
  if (!(await isLikertRequired())) return false
  if (await hasAnsweredLikert(viewer)) return false

  const scale = await likertScaleCache.get().catch(() => null)
  return Boolean(scale?.statements.length)
}

export async function submitLikertAnswers({
  answers,
  viewer,
}: {
  answers: Record<string, unknown>
  viewer: Viewer | null | undefined
}): Promise<CommitResult> {
  const refuse = async (
    key: "unavailable" | "scaleChanged",
  ): Promise<CommitResult> => {
    const copy = await loadPublishedSystemCopy(likertAnswerSystemCopyPage)
    return { ok: false, errors: [], message: systemCopyText(copy[key]) }
  }

  if (!viewer || !(await canSeeLikert(viewer))) return refuse("unavailable")

  const scale = await likertScaleCache.get()
  if (!scale) return refuse("unavailable")

  const submission = buildLikertSubmission(scale, answers)
  if (!submission) return refuse("scaleChanged")

  await saveLikertSubmission(viewer, submission)
  return { ok: true }
}
