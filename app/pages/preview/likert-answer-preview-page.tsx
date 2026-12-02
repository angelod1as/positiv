import { useNavigate } from "react-router"
import { likertScaleCache } from "~/business/cms/likert-scale-cache.server"
import {
  likertAnswerSystemCopyPage,
  likertHistorySystemCopyPage,
} from "~/business/cms/system-copy-pages"
import { assertSystemCopyPreview } from "~/business/cms/system-copy-preview.server"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { LikertAnswer } from "~/components/pages/likert/likert-answer"
import { Alert, AlertDescription } from "~/components/ui/alert"
import { metaCopy } from "~/copy/meta"
import { systemCopyPreviewCopy as copy } from "~/copy/preview"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { CommitResult } from "~types/forms/commit.types"
import type { Route } from "./+types/likert-answer-preview-page"

const {
  preview: { SYSTEM_COPY_PREVIEW },
} = paths

const SAMPLE_PROFILE_ID = "previa"

export function meta({}: Route.MetaArgs) {
  return [
    ...createMetaArray(metaCopy.likert.title),
    { name: "robots", content: "noindex" },
  ]
}

export async function loader({ request }: Route.LoaderArgs) {
  await assertSystemCopyPreview(request)

  const [scale, systemCopy] = await Promise.all([
    likertScaleCache.get().catch(() => null),
    loadSystemCopy(likertAnswerSystemCopyPage, request),
  ])

  return { statements: scale?.statements ?? null, systemCopy }
}

const commitNothing = async (): Promise<CommitResult> => ({ ok: true })

const LikertAnswerPreviewPage = ({ loaderData }: Route.ComponentProps) => {
  const navigate = useNavigate()
  const { copy: text, live } = useSystemCopy(
    likertAnswerSystemCopyPage,
    loaderData.systemCopy,
  )

  return (
    <>
      {live}
      <Alert>
        <AlertDescription>{copy.sampleNotice}</AlertDescription>
      </Alert>
      <LikertAnswer
        statements={loaderData.statements}
        profileId={SAMPLE_PROFILE_ID}
        eventId={null}
        text={text}
        commit={commitNothing}
        onSent={() =>
          void navigate(SYSTEM_COPY_PREVIEW(likertHistorySystemCopyPage.slug))
        }
      />
    </>
  )
}

export default LikertAnswerPreviewPage
