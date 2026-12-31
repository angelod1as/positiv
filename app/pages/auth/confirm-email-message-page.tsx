import { authSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"

import { Button } from "~/components/atoms/button/button"
import { Link } from "~/components/atoms/link/link"
import { Button as NewDesignButton } from "~/components/design/button"
import { NewDesignAuthScreen } from "~/components/organisms/auth-screen/new-design-auth-screen"
import { metaCopy } from "~/copy/meta"
import { sharedCopy } from "~/copy/shared"
import paths from "~/lib/paths"
import { createMetaArray } from "~/lib/helpers/meta"
import { useNewDesign } from "~/lib/hooks/use-new-design"
import type { Route } from "./+types/confirm-email-message-page"

const {
  root: { HOME },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.confirmEmailMessage.title)
}

export async function loader({ request }: Route.LoaderArgs) {
  return { systemCopy: await loadSystemCopy(authSystemCopyPage, request) }
}

const ConfirmEmailMessagePage = ({ loaderData }: Route.ComponentProps) => {
  const { copy: text, live } = useSystemCopy(
    authSystemCopyPage,
    loaderData.systemCopy,
  )

  const newDesign = useNewDesign()

  if (newDesign) {
    return (
      <>
        {live}
        <NewDesignAuthScreen
          title={<SystemCopy inline value={text.confirmTitle} />}
          footer={
            <p>
              <SystemCopy inline value={text.confirmRetry} />
            </p>
          }
        >
          <SystemCopy value={text.confirmInstruction} />
          <p className="text-support text-soft">
            <SystemCopy inline value={text.confirmSpam} />
          </p>
          <NewDesignButton asChild className="self-start">
            <Link variant="unstyled" to={HOME}>
              {sharedCopy.actions.backHome}
            </Link>
          </NewDesignButton>
        </NewDesignAuthScreen>
      </>
    )
  }

  return (
    <Card className="my-12">
      {live}
      <CardHeader>
        <CardTitle className="text-2xl">
          <SystemCopy inline value={text.confirmTitle} />
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <SystemCopy value={text.confirmInstruction} />
        <p className="text-sm">
          <SystemCopy inline value={text.confirmSpam} />
        </p>
      </CardContent>
      <CardFooter className="flex flex-col gap-6">
        <Button to={HOME}>{sharedCopy.actions.backHome}</Button>
        <p className="text-sm">
          <SystemCopy inline value={text.confirmRetry} />
        </p>
      </CardFooter>
    </Card>
  )
}

export default ConfirmEmailMessagePage
