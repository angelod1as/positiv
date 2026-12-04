import { useCallback, useMemo } from "react"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { getUserContext } from "~/business/auth/auth.server"
import { systemCopyText } from "~/business/cms/system-copy"
import { accountSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import {
  findOrphanedProfile,
  getObjectiveAnswers,
} from "~/business/profile/profiles.server"
import { buildBasicDataLayout } from "~/components/forms/custom/basic-data/build-basic-data-layout"
import { buildBasicDataQuestions } from "~/components/forms/custom/basic-data/build-basic-data-questions"
import { toBasicDataAnswers } from "~/components/forms/custom/basic-data/to-basic-data-answers"
import { commitJson } from "~/components/forms/runtime/commit-json"
import { FormRunner } from "~/components/forms/runtime/form-runner"
import { gridPresentation } from "~/components/forms/runtime/presentations/grid"
import type { Answers } from "~/components/forms/runtime/question.types"
import { buildSingleScreenFlow } from "~/components/forms/runtime/single-screen-flow"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { metaCopy } from "~/copy/meta"
import { trackEvent } from "~/lib/analytics/umami"
import { cpfExemptionLinks } from "~/lib/helpers/cpf-exemption-link"
import { createMetaArray } from "~/lib/helpers/meta"
import { logger } from "~/lib/logger/logger.server"
import paths from "~/lib/paths"
import type { CommitResult } from "~types/forms/commit.types"
import type { Route } from "./+types/basic-data-page"

const {
  dash: {
    DASHBOARD,
    account: { ACCOUNT_READY, BASIC_DATA_COMMIT },
  },
  admin: { ADMIN_DASHBOARD },
} = paths


export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.basicData.title)
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { currentProfile, currentUser } = await getUserContext(request, params)

  const profile = currentProfile && {
    ...currentProfile,
    ...(await getObjectiveAnswers({ profileId: currentProfile.id })),
  }

  // Check for orphaned profile with user's email
  let orphanedProfile = null
  if (currentUser?.email) {
    try {
      orphanedProfile = (await findOrphanedProfile(currentUser.email)) ?? null
    } catch (error) {
      // Log unexpected errors but don't fail the loader
      logger.error("Error checking for orphaned profile", { error })
    }
  }

  // Only an admin can exempt someone from the CPF, so the way to ask points at
  // the profile they would open. A visitor with no profile yet has nothing to
  // point at.
  return {
    profile,
    orphanedProfile,
    cpfExemptionLinks: profile
      ? cpfExemptionLinks({ profileId: profile.id })
      : null,
    systemCopy: await loadSystemCopy(accountSystemCopyPage, request),
  }
}

const BasicDataPage = ({ loaderData }: Route.ComponentProps) => {
  const { profile, orphanedProfile, cpfExemptionLinks: links = null } =
    loaderData || {}
  const navigate = useNavigate()
  const { copy: text, live } = useSystemCopy(
    accountSystemCopyPage,
    loaderData.systemCopy,
  )

  // A profile waiting under this e-mail is the person's own history, from
  // before they had an account. It is what the form should open holding.
  const profileData = orphanedProfile || profile

  // Read from the account, never from a profile left behind: only an admin sets
  // it, and on the profile the person is signed in as.
  const cpfExempt = profile?.cpf_exempt === true
  const requestLink = links?.request
  const changeLink = links?.change

  const questions = useMemo(
    () => buildBasicDataQuestions({ cpfExempt }),
    [cpfExempt],
  )

  // Kept to the same identity across renders: a presentation that changes
  // identity remounts the run, and with it everything already typed.
  const BasicDataScreen = useMemo(
    () =>
      gridPresentation(
        buildBasicDataLayout({
          cpfExempt,
          links:
            requestLink && changeLink
              ? { request: requestLink, change: changeLink }
              : null,
          text,
        }),
      ),
    [cpfExempt, requestLink, changeLink, text],
  )
  const initialAnswers = useMemo(
    () => toBasicDataAnswers(profileData ?? null),
    [profileData],
  )

  const commit = useCallback(
    async (answers: Answers): Promise<CommitResult> => {
      return commitJson(BASIC_DATA_COMMIT, answers, (pathname) =>
        void navigate(pathname),
      )
    },
    [navigate],
  )

  const flow = useMemo(
    () => buildSingleScreenFlow(questions, commit),
    [questions, commit],
  )

  // Whether this has been done before is read from the row that will be
  // adopted, and before the save: a returning person whose profile was waiting
  // under their e-mail is not filling this in for the first time, and by the
  // time the run is done basic_data_filled is true for everyone.
  //
  // The admin panel is read from the account instead, because roles hang off
  // user_id and a profile left behind has none — an orphan is never an admin.
  const destination = can(profile, PERMISSIONS.ADMIN_PANEL)
    ? ADMIN_DASHBOARD
    : profileData?.basic_data_filled
      ? DASHBOARD
      : ACCOUNT_READY

  return (
    <>
      {live}
      <div>
        <h1>
          <SystemCopy inline value={text.basicDataTitle} />
        </h1>
        <p className="text-muted-foreground">
          <SystemCopy
            inline
            value={
              orphanedProfile
                ? text.basicDataOrphan
                : profile?.basic_data_filled
                  ? text.basicDataUpdate
                  : text.basicDataInitial
            }
          />
        </p>
      </div>

      <FormRunner
        questions={questions}
        flow={flow}
        presentation={BasicDataScreen}
        initialAnswers={initialAnswers}
        // No persistence, deliberately: the answers include a CPF and an RG,
        // and persistence writes them to sessionStorage.
        onDone={() => {
          trackEvent("basic_data_saved", {
            firstTime: !profileData?.basic_data_filled,
          })
          toast.success(systemCopyText(text.basicDataSaved))
          void navigate(destination)
        }}
      />
    </>
  )
}

export default BasicDataPage
