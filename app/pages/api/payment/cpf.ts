import type { ActionFunctionArgs } from "react-router"
import { authText } from "~/business/auth/auth-copy.server"
import { getUserContext } from "~/business/auth/auth.server"
import { savePaymentCpf } from "~/business/payment/payment-cpf.server"
import { paymentsCopy } from "~/copy/payments"
import { readFormData } from "~/lib/request/read-form-data.server"

/**
 * A route of its own rather than the page's action: the page's action creates
 * the charge and answers with a redirect out of the app, which is not
 * what saving a CPF should do.
 */
export async function action({ request, params }: ActionFunctionArgs) {
  const { currentProfile } = await getUserContext(request, params)

  if (!currentProfile) {
    return Response.json(
      { ok: false, error: await authText("loginRequired") },
      { status: 403 },
    )
  }

  const formData = await readFormData(request)
  const result = await savePaymentCpf({
    profileId: currentProfile.id,
    cpf: String(formData.get("cpf") ?? ""),
  })

  if (!result.success) {
    return Response.json(
      {
        ok: false,
        error: result.errors[0]?.message ?? paymentsCopy.errors.invalidCpf,
      },
      { status: 422 },
    )
  }

  return Response.json({ ok: true })
}
