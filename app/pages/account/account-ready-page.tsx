import { useEffect } from "react"
import { accountSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { Button } from "~/components/atoms/button/button"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { accountReadyCopy } from "~/copy/account"
import { metaCopy } from "~/copy/meta"
import { trackEvent } from "~/lib/analytics/umami"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { Route } from "./+types/account-ready-page"

const {
  dash: { DASHBOARD },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.accountReady.title)
}

export async function loader({ request }: Route.LoaderArgs) {
  return { systemCopy: await loadSystemCopy(accountSystemCopyPage, request) }
}

const AccountReadyPage = ({ loaderData }: Route.ComponentProps) => {
  const { copy: text, live } = useSystemCopy(
    accountSystemCopyPage,
    loaderData.systemCopy,
  )

  useEffect(() => {
    trackEvent("onboarding_finished")
  }, [])

  return (
    <Card className="my-12">
      {live}
      <CardHeader>
        <CardTitle className="text-2xl">
          <h1>
            <SystemCopy inline value={text.readyTitle} />
          </h1>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <SystemCopy value={text.accountReady} />
      </CardContent>

      <CardFooter>
        <Button to={DASHBOARD}>{accountReadyCopy.cta}</Button>
      </CardFooter>
    </Card>
  )
}

export default AccountReadyPage
