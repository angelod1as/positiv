import { type ReactNode, useRef } from "react"
import { Link, redirect } from "react-router"
import { getUserContext } from "~/business/auth/auth.server"
import { findUserApplication } from "~/business/application/find-user-application.server"
import { dashboardSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { Button } from "~/components/atoms/button/button"
import { Button as NewDesignButton } from "~/components/design/button"
import { useCoverLight } from "~/components/pages/page/new-design/use-cover-light"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { createMetaArray } from "~/lib/helpers/meta"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import { useNewDesignContext } from "~/lib/hooks/new-design-context"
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
  const newDesign = useNewDesignContext()

  if (newDesign) return <NewDesignConfirmation text={text} live={live} />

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

type ConfirmationProps = {
  text: ReturnType<typeof useSystemCopy<typeof dashboardSystemCopyPage>>["copy"]
  live: ReactNode
}

/**
 * The application sent, under the new design: the end of the most important
 * form on the site gets the texture and the light that follows the pointer,
 * the cover's moment (WEB-146). With reduced motion the light stays still.
 * Every word is in the HTML from the start; nothing appears by animating.
 */
function NewDesignConfirmation({ text, live }: ConfirmationProps) {
  const momentRef = useRef<HTMLDivElement>(null)
  useCoverLight(momentRef)

  return (
    <section className="my-6 flex flex-col gap-8">
      {live}
      <div
        ref={momentRef}
        data-testid="confirmation-moment"
        className="relative isolate flex min-h-64 flex-col justify-end overflow-hidden rounded-cover px-6 py-10 text-white md:min-h-80 md:px-10 md:py-12"
      >
        {/* The texture in its own colors, as the sign-in draws it, with a
            shade only where the title sits so the white still reads. */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-malha saturate-130 brightness-104"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 -z-10 h-3/4 bg-linear-to-t from-black/55 to-transparent"
        />
        <div
          aria-hidden
          className="cover-light pointer-events-none absolute inset-0 -z-10"
        />
        <h1 className="text-section text-white">
          <SystemCopy inline value={text.confirmationTitle} />
        </h1>
      </div>

      <div className="flex flex-col gap-4 text-body text-ink">
        <SystemCopy value={text.confirmationReceived} />
        <SystemCopy value={text.confirmationWarning} />
        <SystemCopy value={text.confirmationEmail} />
      </div>

      <NewDesignButton asChild className="self-start">
        <Link to={DASHBOARD}>{applicationConfirmationCopy.backToDashboard}</Link>
      </NewDesignButton>
    </section>
  )
}
