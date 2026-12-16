import { type ActionFunctionArgs, redirect } from "react-router"
import { safeRedirect } from "~/lib/helpers/safe-redirect"
import { ageConfirmedSetCookie } from "~/lib/request/age-gate.server"
import { readFormData } from "~/lib/request/read-form-data.server"
import paths from "~/lib/paths"

// The "Sim" of the age question. A plain form post, so it works before the
// page hydrates too; the redirect brings the person back where they were.
export async function action({ request }: ActionFunctionArgs) {
  const formData = await readFormData(request)
  const redirectTo = formData.get("redirectTo")

  return redirect(
    safeRedirect(
      typeof redirectTo === "string" ? redirectTo : null,
      paths.root.HOME,
    ),
    { headers: { "Set-Cookie": ageConfirmedSetCookie() } },
  )
}
