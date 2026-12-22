import { redirect } from "react-router"
import { getUserContext } from "~/business/auth/auth.server"
import { canSeeLikert } from "~/business/profile/likert-answers.server"
import paths from "~/lib/paths"
import type { Route } from "./+types/likert-page"

const {
  dash: {
    account: { ACCOUNT },
    participant: { MY_PARTIES },
  },
} = paths

// The history moved to Minhas festas; links to the old address still land.
export async function loader({ request, params }: Route.LoaderArgs) {
  const { currentProfile } = await getUserContext(request, params)
  if (!currentProfile || !(await canSeeLikert(currentProfile))) {
    return redirect(ACCOUNT)
  }
  return redirect(MY_PARTIES)
}
