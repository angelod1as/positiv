import { redirect } from "react-router"
import paths from "~/lib/paths"
import type { Route } from "./+types/admin-participants-redirect-page"

const {
  admin: { ADMIN_PARTICIPANTS },
} = paths

export async function loader({ request, params }: Route.LoaderArgs) {
  const rest = params["*"] ? `/${params["*"]}` : ""
  const { search } = new URL(request.url)

  return redirect(`${ADMIN_PARTICIPANTS}${rest}${search}`, 301)
}

export default function AdminParticipantsRedirectPage() {
  return null
}
