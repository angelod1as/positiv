import { redirect } from "react-router"
import { getUserContext } from "~/business/auth/auth.server"
import { findUserApplication } from "~/business/application/find-user-application.server"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { Button } from "~/components/atoms/button/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { createMetaArray } from "~/lib/helpers/meta"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import paths from "~/lib/paths"
import type { Route } from "./+types/event-application-confirmation-page"
import { applicationConfirmationCopy } from "~/copy/events"
import { metaCopy } from "~/copy/meta"

const {
  dash: { DASHBOARD },
} = paths

export async function loader({ request, params }: Route.LoaderArgs) {
  assertUuidParams(params.id)

  const { currentProfile } = await getUserContext(request, params)

  if (!params.id || !currentProfile) return redirect(DASHBOARD)

  const application = await findUserApplication(params.id, currentProfile.id)

  if (!application) return redirect(DASHBOARD)

  return { systemCopy: await loadSystemCopy(dashboardSystemCopyPage, request) }
}

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.applicationConfirmation)
}

const EventApplicationConfirmationPage = ({
  loaderData,
}: Route.ComponentProps) => {
  const { copy: text, live } = useSystemCopy(
    dashboardSystemCopyPage,
    loaderData.systemCopy,
  )

  return (
    <Card className="my-12">
      {live}
      <CardHeader>
        <CardTitle className="text-2xl">
          <h1>
            <SystemCopy inline value={text.confirmationTitle} />
          </h1>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <SystemCopy value={text.confirmationReceived} />
        <SystemCopy value={text.confirmationWarning} />
        <SystemCopy value={text.confirmationEmail} />
      </CardContent>

      <CardFooter>
        <Button to={DASHBOARD}>{applicationConfirmationCopy.backToDashboard}</Button>
      </CardFooter>
    </Card>
  )
}

export default EventApplicationConfirmationPage
