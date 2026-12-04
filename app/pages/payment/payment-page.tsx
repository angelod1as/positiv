import { useEffect, useState } from "react"
import { Form, redirect, useFetcher, useNavigation } from "react-router"
import { redirectWithError } from "remix-toast"
import { getUserContext } from "~/business/auth/auth.server"
import { pickOption } from "~/business/payment/payment-checkout.server"
import { isCardPaymentsEnabled } from "~/business/settings/app-settings.server"
import { isOnlinePaymentsEnabled } from "~/business/payment/online-payments.server"
import { isValidCpf, normalizeCpf } from "~/lib/helpers/cpf"
import type { PaymentOption } from "~/business/payment/pricing"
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
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group"
import { metaCopy } from "~/copy/meta"
import { paymentsCopy } from "~/copy/payments"
import { trackEvent } from "~/lib/analytics/umami"
import { formatCurrency } from "~/lib/helpers/format-currency"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import { createMetaArray } from "~/lib/helpers/meta"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import paths from "~/lib/paths"
import type { Route } from "./+types/payment-page"
import { loadPaymentPage, type PaymentPageData } from "~/business/payment/payment-page.server"
import { readFormData } from "~/lib/request/read-form-data.server"

const { page, errors } = paymentsCopy

type PaymentTexts = Texts<keyof typeof paymentSystemCopyPage.fields>

async function notYours(): Promise<never> {
  throw await redirectWithError(
    paths.dash.DASHBOARD,
    await paymentText("notYours"),
  )
}

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.payment.title)
}

export async function loader({ params, request }: Route.LoaderArgs) {
  assertUuidParams(params.paymentId)

  const { currentProfile } = await getUserContext(request, params)

  if (!currentProfile) return notYours()

  const [data, systemCopy] = await Promise.all([
    loadPaymentPage({
      paymentId: params.paymentId,
      profileId: currentProfile.id,
      onlinePaymentsEnabled: await isOnlinePaymentsEnabled(),
      cardPaymentsEnabled: await isCardPaymentsEnabled(),
    }),
    loadSystemCopy(paymentSystemCopyPage, request),
  ])

  return { ...data, systemCopy }
}

export async function action({ params, request }: Route.ActionArgs) {
  assertUuidParams(params.paymentId)

  const { currentProfile } = await getUserContext(request, params)

  if (!currentProfile) return notYours()

  const formData = await readFormData(request)
  const result = await pickOption({
    paymentId: params.paymentId,
    profileId: currentProfile.id,
    optionId: String(formData.get("optionId") ?? ""),
  })

  if (!result.success) {
    return redirectWithError(
      paths.payment.PAYMENT(params.paymentId),
      result.errors[0]?.message ?? errors.generic,
    )
  }

  // The provider hosts the checkout, so this leaves the app on purpose.
  return redirect(result.data.invoiceUrl)
}

const PaymentPage = ({ loaderData }: Route.ComponentProps) => {
  const data = loaderData as PaymentPageData & {
    viaToken?: boolean
    systemCopy: Route.ComponentProps["loaderData"]["systemCopy"]
  }
  const { copy: text, live } = useSystemCopy(
    paymentSystemCopyPage,
    data.systemCopy,
  )

  useEffect(() => {
    trackEvent("payment_page_opened", { state: data.state })
  }, [data.state])

  return (
    <Card className="my-12">
      {live}
      <CardHeader>
        <CardTitle className="text-2xl">
          <h1>
            <SystemCopy
              inline
              value={text.paymentTitle}
              values={{ evento: data.eventTitle }}
            />
          </h1>
        </CardTitle>
      </CardHeader>
      {(data.state === "ready" || data.state === "needs_cpf") && (
        <CardContent>
          <PaymentBetaNotice eventTitle={data.eventTitle} />
        </CardContent>
      )}
      {renderState(data, !data.viaToken, text)}
    </Card>
  )
}

// A token link may be opened signed out, and the dashboard would only put the
// login wall back in front of the visitor.
function renderState(
  data: PaymentPageData,
  showDashboard: boolean,
  text: PaymentTexts,
) {
  switch (data.state) {
    case "paid":
      return (
        <Receipt
          amount={data.amount}
          paidAt={data.paidAt}
          showDashboard={showDashboard}
          text={text}
        />
      )
    case "closed":
      return <Closed showDashboard={showDashboard} text={text} />
    case "needs_cpf":
      return <CpfGate providerName={data.providerName} text={text} />
    case "ready":
      return <Options data={data} text={text} />
  }
}

const Receipt = ({
  amount,
  paidAt,
  showDashboard,
  text,
}: {
  amount: number
  paidAt: string
  showDashboard: boolean
  text: PaymentTexts
}) => (
  <>
    <CardContent className="flex flex-col gap-4">
      <h2 className="font-bold">
        <SystemCopy inline value={text.paidTitle} />
      </h2>
      <SystemCopy
        value={text.paidBody}
        values={{
          valor: formatCurrency(amount),
          data: formatDateTime(paidAt).full ?? "",
        }}
      />
    </CardContent>
    {showDashboard && (
      <CardFooter>
        <Button to={paths.dash.DASHBOARD} variant="outline">
          {page.backToDashboard}
        </Button>
      </CardFooter>
    )}
  </>
)

const Closed = ({
  showDashboard,
  text,
}: {
  showDashboard: boolean
  text: PaymentTexts
}) => (
  <>
    <CardContent className="flex flex-col gap-4">
      <h2 className="font-bold">
        <SystemCopy inline value={text.closedTitle} />
      </h2>
      <SystemCopy value={text.closedBody} />
    </CardContent>
    {showDashboard && (
      <CardFooter>
        <Button to={paths.dash.DASHBOARD} variant="outline">
          {page.backToDashboard}
        </Button>
      </CardFooter>
    )}
  </>
)

/**
 * No charge can be created without a CPF the provider accepts, so the options
 * are not even offered until the profile carries one. Validated here as well as
 * on the server, so a typo is answered without a round trip.
 */
const CpfGate = ({
  providerName,
  text,
}: {
  providerName: string
  text: PaymentTexts
}) => {
  const fetcher = useFetcher()
  const [cpf, setCpf] = useState("")
  const [error, setError] = useState<string | null>(null)

  // The client refuses a CPF whose digits do not add up, so the server only
  // says no for a reason the client could not see — an expired session, most of
  // all. Left unread, the button just goes quiet.
  const refused =
    fetcher.data && fetcher.data.ok === false ? fetcher.data.error : null

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!isValidCpf(cpf)) {
      setError(errors.invalidCpf)
      return
    }
    setError(null)
    fetcher.submit(
      { cpf: normalizeCpf(cpf) },
      { method: "post", action: paths.payment.PAYMENT_CPF_COMMIT },
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <CardContent className="flex flex-col gap-4">
        <h2 className="font-bold">
          <SystemCopy inline value={text.cpfTitle} />
        </h2>
        <SystemCopy value={text.cpfBody} values={{ provedor: providerName }} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="cpf">{page.cpfLabel}</Label>
          <Input
            id="cpf"
            name="cpf"
            inputMode="numeric"
            value={cpf}
            onChange={(event) => setCpf(event.target.value)}
          />
          {(error || refused) && (
            <p className="text-destructive text-sm">{error ?? refused}</p>
          )}
        </div>
      </CardContent>
      <CardFooter>
        <Button type="submit" disabled={fetcher.state !== "idle"}>
          {page.cpfSubmit}
        </Button>
      </CardFooter>
    </form>
  )
}

const Options = ({
  data,
  text,
}: {
  data: Extract<PaymentPageData, { state: "ready" }>
  text: PaymentTexts
}) => {
  // A second submit opens a second charge, and only one of them can end
  // up on the row. The action refuses the loser and deletes it, but the click
  // is better not taken at all.
  const navigation = useNavigation()
  const submitting = navigation.state !== "idle"

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const optionId = new FormData(event.currentTarget).get("optionId")
    const option = data.options.find((item) => item.id === optionId)
    if (!option) return

    trackEvent("payment_method_picked", {
      method: option.method,
      installments: option.installmentCount ?? 1,
    })
  }

  return (
    <Form method="post" onSubmit={handleSubmit}>
      <CardContent className="flex flex-col gap-4">
        <h2 className="font-bold">
          <SystemCopy inline value={text.chooseOption} />
        </h2>
        <p className="text-muted-foreground text-sm">
          <SystemCopy
            inline
            value={text.priceIntro}
            values={{ valor: formatCurrency(data.baseAmount) }}
          />
        </p>
        <RadioGroup
          name="optionId"
          defaultValue={data.chosen?.id ?? "pix"}
          className="gap-3"
        >
          {/* One card per option, the whole card clickable. Named by the line
              with its total, described by the one saying what sets it apart
              -- the Pix discount, or how the installments fall. */}
          {data.options.map((option: PaymentOption) => {
            const breakdown = paymentsCopy.options.breakdown(
              data.baseAmount,
              option,
            )
            return (
              <Label
                key={option.id}
                htmlFor={option.id}
                className="has-[[data-state=checked]]:border-primary flex cursor-pointer items-start gap-3 rounded-md border p-4"
              >
                <RadioGroupItem
                  value={option.id}
                  id={option.id}
                  aria-labelledby={`${option.id}-title`}
                  aria-describedby={
                    breakdown ? `${option.id}-breakdown` : undefined
                  }
                  className="mt-0.5"
                />
                <span className="flex flex-1 flex-col gap-1">
                  <span
                    id={`${option.id}-title`}
                    className="flex justify-between gap-4 font-medium"
                  >
                    <span>{paymentsCopy.options.title(option)}</span>{" "}
                    <span className="whitespace-nowrap">
                      {formatCurrency(option.total)}
                    </span>
                  </span>
                  {breakdown && (
                    <span
                      id={`${option.id}-breakdown`}
                      className="text-muted-foreground text-sm font-normal"
                    >
                      {breakdown}
                    </span>
                  )}
                </span>
              </Label>
            )
          })}
        </RadioGroup>
        {data.options.some((option) => (option.installmentCount ?? 1) > 1) && (
          <p className="text-muted-foreground text-sm">
            <SystemCopy inline value={text.installmentsNote} />
          </p>
        )}
        <SystemCopy
          value={text.dueAt}
          values={{ data: formatDateTime(data.dueAt).full ?? "" }}
        />
      </CardContent>
      <CardFooter className="pt-6">
        <Button type="submit" disabled={submitting}>
          {page.pay}
        </Button>
      </CardFooter>
    </Form>
  )
}

export default PaymentPage
