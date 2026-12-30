import { Link } from "~/components/atoms/link/link"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { Button } from "~/components/atoms/button/button"
import { Button as NewDesignButton } from "~/components/design/button"
import { NewDesignAuthScreen } from "~/components/organisms/auth-screen/new-design-auth-screen"
import { authSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { registrationErrorCopy } from "~/copy/auth"
import { metaCopy } from "~/copy/meta"
import { sharedCopy } from "~/copy/shared"
import paths from "~/lib/paths"
import { POSITIV_WHATSAPP } from "~/lib/constants/constants"
import { createMetaArray } from "~/lib/helpers/meta"
import { useNewDesign } from "~/lib/hooks/use-new-design"
import type { Route } from "./+types/registration-error-page"

const {
  root: { HOME },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.registrationError.title)
}

export async function loader({ request }: Route.LoaderArgs) {
  return { systemCopy: await loadSystemCopy(authSystemCopyPage, request) }
}

const RegistrationErrorPage = ({ loaderData }: Route.ComponentProps) => {
  const { copy: text, live } = useSystemCopy(
    authSystemCopyPage,
    loaderData.systemCopy,
  )
  const whatsappLink = `https://wa.me/${POSITIV_WHATSAPP}?text=${encodeURIComponent(registrationErrorCopy.whatsappMessage)}`

  const newDesign = useNewDesign()

  if (newDesign) {
    return (
      <>
        {live}
        <NewDesignAuthScreen
          title={<SystemCopy inline value={text.registrationErrorTitle} />}
        >
          <SystemCopy value={text.registrationError} />
          <div className="flex flex-wrap gap-3">
            <NewDesignButton asChild>
              <Link
                variant="unstyled"
                to={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                {registrationErrorCopy.whatsappCta}
              </Link>
            </NewDesignButton>
            <NewDesignButton asChild variant="outlined">
              <Link variant="unstyled" to={HOME}>
                {sharedCopy.actions.backHome}
              </Link>
            </NewDesignButton>
          </div>
        </NewDesignAuthScreen>
      </>
    )
  }

  return (
    <Card className="my-12">
      {live}
      <CardHeader>
        <CardTitle className="text-2xl">
          <SystemCopy inline value={text.registrationErrorTitle} />
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <SystemCopy value={text.registrationError} />
      </CardContent>
      <CardFooter className="flex flex-col gap-6">
        <Link
          to={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full"
        >
          <Button className="w-full bg-green hover:bg-green/90">
            {registrationErrorCopy.whatsappCta}
          </Button>
        </Link>
        <Button to={HOME} variant="outline">
          {sharedCopy.actions.backHome}
        </Button>
      </CardFooter>
    </Card>
  )
}

export default RegistrationErrorPage
