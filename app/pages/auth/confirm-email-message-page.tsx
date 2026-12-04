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
import { confirmEmailMessageCopy } from "~/copy/auth"
import { metaCopy } from "~/copy/meta"
import { sharedCopy } from "~/copy/shared"
import paths from "~/lib/paths"
import { createMetaArray } from "~/lib/helpers/meta"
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

  return (
    <Card className="my-12">
      {live}
      <CardHeader>
        <CardTitle className="text-2xl">
          {confirmEmailMessageCopy.title}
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
