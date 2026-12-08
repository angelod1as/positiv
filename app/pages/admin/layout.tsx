import { Outlet, useMatches } from "react-router"
import { redirectWithError } from "remix-toast"
import { getUserContext } from "~/business/auth/auth.server"
import { can, PERMISSIONS } from "~/business/auth/permissions"
import { sanityStudioUrl } from "~/business/cms/sanity-client.server"
import { paymentProvider } from "~/business/payment/payment-provider.server"
import { AdminShell } from "~/components/organisms/admin-shell/admin-shell"
import type {
  AdminHandle,
  Crumb,
} from "~/components/organisms/admin-shell/admin-trail"
import { adminLayoutCopy } from "~/copy/admin"
import paths from "~/lib/paths"
import type { Route } from "./+types/layout"

const {
  root: { HOME },
} = paths

export async function loader({ request, params }: Route.LoaderArgs) {
  const { currentProfile } = await getUserContext(request, params)
  if (!can(currentProfile, PERMISSIONS.ADMIN_PANEL)) {
    return redirectWithError(HOME, adminLayoutCopy.accessDenied)
  }

  return {
    studioUrl: sanityStudioUrl(),
    // The payments list on the provider's dashboard, only for who handles money.
    asaasUrl: can(currentProfile, PERMISSIONS.PAYMENTS_MANAGE)
      ? paymentProvider().chargeDashboardUrl(null)
      : null,
  }
}

function isAdminHandle(handle: unknown): handle is AdminHandle {
  return (
    typeof handle === "object" &&
    handle !== null &&
    typeof (handle as AdminHandle).trail === "function"
  )
}

// The deepest page that names its path wins, fed its own loader data.
function useTrail(): Crumb[] {
  const matches = useMatches()
  for (let index = matches.length - 1; index >= 0; index--) {
    const { handle, loaderData } = matches[index]
    if (isAdminHandle(handle)) return handle.trail(loaderData)
  }
  return []
}

const AdminLayout = ({ loaderData }: Route.ComponentProps) => {
  const trail = useTrail()

  return (
    <AdminShell
      studioUrl={loaderData.studioUrl}
      asaasUrl={loaderData.asaasUrl}
      trail={trail}
    >
      <Outlet />
    </AdminShell>
  )
}

export default AdminLayout
