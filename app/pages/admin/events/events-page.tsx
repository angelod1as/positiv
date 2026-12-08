import { getEventsForDashboard } from "~/business/event/event.server"
import {
  adminMeta,
  adminTrail,
  type AdminHandle,
} from "~/components/organisms/admin-shell/admin-trail"
import { AdminDashboardEventsTable } from "~/components/organisms/tables/admin/events-table"
import { adminMenuCopy } from "~/copy/admin"
import type { Route } from "./+types/events-page"

export const handle: AdminHandle = {
  trail: () => adminTrail.section("events"),
}

export function meta({}: Route.MetaArgs) {
  return adminMeta(handle.trail(undefined))
}

export async function loader() {
  return { events: await getEventsForDashboard() }
}

const EventsPage = ({ loaderData }: Route.ComponentProps) => (
  <>
    <h1>{adminMenuCopy.sections.events}</h1>
    <AdminDashboardEventsTable events={loaderData.events} />
  </>
)

export default EventsPage
