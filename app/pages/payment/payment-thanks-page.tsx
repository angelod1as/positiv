import { useEffect } from "react"
import { redirectWithError } from "remix-toast"
import { getUserContext } from "~/business/auth/auth.server"
import { isOnlinePaymentsEnabled } from "~/business/payment/online-payments.server"
import { Button } from "~/components/atoms/button/button"
import { type SystemCopy as Texts } from "~/business/cms/system-copy"
import { paymentSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { paymentText } from "~/business/payment/payment-copy.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { PaymentBetaNotice } from "~/components/molecules/payment-beta-notice/payment-beta-notice"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { metaCopy } from "~/copy/meta"
import { paymentsCopy } from "~/copy/payments"
import { trackEvent } from "~/lib/analytics/umami"
import { createMetaArray } from "~/lib/helpers/meta"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import paths from "~/lib/paths"
import type { Route } from "./+types/payment-thanks-page"
import {
  loadPaymentThanks,
  type PaymentThanksData,
} from "~/business/payment/payment-page.server"

const { page } = paymentsCopy

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.paymentThanks.title)
}

/**
 * Where the provider sends the participant once they are done on its side —
 * which is before the money is confirmed. The page reads the row and writes
 * nothing: only the webhook may mark a payment paid.
 */
export async function loader({ params, request }: Route.LoaderArgs) {
  assertUuidParams(params.paymentId)

  const { currentProfile } = await getUserContext(request, params)

  if (!currentProfile) {
    throw await redirectWithError(
      paths.dash.DASHBOARD,
      await paymentText("notYours"),
    )
  }

  const [data, betaNotice, systemCopy] = await Promise.all([
    loadPaymentThanks({
      paymentId: params.paymentId,
      profileId: currentProfile.id,
    }),
    isOnlinePaymentsEnabled(),
    loadSystemCopy(paymentSystemCopyPage, request),
  ])

  return { ...data, betaNotice, systemCopy }
}

/**
 * Three answers, not two. A charge cancelled or expired between the provider's
 * redirect and this page loading is closed, and telling that person a
 * confirmation email is on its way promises something nothing will send.
 */
function thanksMessage(
  data: PaymentThanksData,
  text: Texts<keyof typeof paymentSystemCopyPage.fields>,
) {
  if (data.state === "paid") {
    return { title: text.thanksPaidTitle, body: text.thanksPaidBody }
  }
  if (data.state === "closed") {
    return { title: text.closedTitle, body: text.closedBody }
  }
  return { title: text.thanksTitle, body: text.thanksBody }
}

const PaymentThanksPage = ({ loaderData }: Route.ComponentProps) => {
  const data = loaderData as PaymentThanksData & {
    betaNotice: boolean
    viaToken?: boolean
    systemCopy: Route.ComponentProps["loaderData"]["systemCopy"]
  }
  const { copy: text, live } = useSystemCopy(
    paymentSystemCopyPage,
    data.systemCopy,
  )
  const { title, body } = thanksMessage(data, text)

  const reached = data.state !== "closed"
  useEffect(() => {
    if (reached) trackEvent("payment_thanks_reached")
  }, [reached])

  return (
    <Card className="my-12">
      {live}
      <CardHeader>
        <CardTitle className="text-2xl">
          <h1>
            <SystemCopy inline value={title} />
          </h1>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {data.betaNotice && <PaymentBetaNotice eventTitle={data.eventTitle} />}
        <SystemCopy value={body} />
      </CardContent>
      {/* A signed-out payer arrives through the token link, and the dashboard
          would only put the login wall back in front of them. */}
      {!data.viaToken && (
        <CardFooter>
          <Button to={paths.dash.DASHBOARD} variant="outline">
            {page.backToDashboard}
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}

export default PaymentThanksPage
