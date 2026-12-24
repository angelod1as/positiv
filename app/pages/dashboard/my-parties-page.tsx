import { ArrowLeft } from "lucide-react"
import { useLocation } from "react-router"
import { getUserContext } from "~/business/auth/auth.server"
import { listAttendedEvents } from "~/business/application/attended-events.server"
import {
  dashboardSystemCopyPage,
  likertSystemCopyPage,
} from "~/business/cms/system-copy-pages"
import {
  loadSystemCopy,
  type LoadedSystemCopy,
} from "~/business/cms/system-copy.server"
import {
  canSeeLikert,
  showsLikertEntryPoints,
} from "~/business/profile/likert-answers.server"
import { listLikertSubmissions } from "~/business/profile/likert-submissions.server"
import { Link } from "~/components/atoms/link/link"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { LikertHistory } from "~/components/organisms/likert-history/likert-history"
import { MyPartiesTable } from "~/components/organisms/tables/member/my-parties-table"
import { dashboardCopy } from "~/copy/dashboard"
import { metaCopy } from "~/copy/meta"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { Route } from "./+types/my-parties-page"

const {
  dash: { DASHBOARD },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.myParties.title)
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { currentProfile } = await getUserContext(request, params)
  if (!currentProfile) throw new Response(null, { status: 401 })

  const [parties, canSee, showsLikert, systemCopy] = await Promise.all([
    listAttendedEvents(currentProfile.id),
    canSeeLikert(currentProfile),
    showsLikertEntryPoints(),
    loadSystemCopy(dashboardSystemCopyPage, request),
  ])

  const [submissions, likertCopy] = canSee
    ? await Promise.all([
        listLikertSubmissions(currentProfile.id, currentProfile),
        loadSystemCopy(likertSystemCopyPage, request),
      ])
    : [[], null]

  // Reachable by link only, the scale is not offered to anyone; whoever
  // answered it still finds their history here.
  const likert =
    likertCopy && (showsLikert || submissions.length > 0)
      ? {
          submissions: submissions.map(({ id, submittedAt }) => ({
            id,
            submittedAt: submittedAt.toISOString(),
          })),
          systemCopy: likertCopy,
        }
      : null

  return { parties, likert, systemCopy }
}

function LikertSection({
  submissions,
  systemCopy,
}: {
  submissions: { id: string; submittedAt: string }[]
  systemCopy: LoadedSystemCopy<keyof typeof likertSystemCopyPage.fields>
}) {
  const { copy: text, live } = useSystemCopy(likertSystemCopyPage, systemCopy)
  const location = useLocation()
  const justSent =
    (location.state as { likertSent?: boolean } | null)?.likertSent === true

  return (
    <>
      {live}
      <LikertHistory submissions={submissions} text={text} justSent={justSent} />
    </>
  )
}

const MyPartiesPage = ({ loaderData }: Route.ComponentProps) => {
  const { parties, likert } = loaderData
  const { copy: text, live } = useSystemCopy(
    dashboardSystemCopyPage,
    loaderData.systemCopy,
  )

  return (
    <>
      {live}
      <section className="flex flex-col gap-4">
        <Link
          to={DASHBOARD}
          className="flex w-fit items-center gap-1 text-sm text-muted-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {dashboardCopy.myParties.back}
        </Link>
        <h1 className="mb-0">
          <SystemCopy inline value={text.myPartiesTitle} />
        </h1>
        {parties.length > 0 ? (
          <>
            <SystemCopy value={text.myPartiesIntro} />
            <MyPartiesTable parties={parties} />
          </>
        ) : (
          <SystemCopy value={text.myPartiesEmpty} />
        )}
      </section>

      {likert && (
        <LikertSection
          submissions={likert.submissions}
          systemCopy={likert.systemCopy}
        />
      )}
    </>
  )
}

export default MyPartiesPage
