import { getAdminEventById } from "~/business/event/event.server"
import { EventForm } from "~/components/forms/admin/event-form"
import { adminEventsCopy } from "~/copy/admin/events"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import {
  adminMeta,
  adminTrail,
  type AdminHandle,
} from "~/components/organisms/admin-shell/admin-trail"
import type { Route } from "./+types/create-edit-event"

export const handle: AdminHandle<Route.ComponentProps["loaderData"]> = {
  trail: (data) => adminTrail.eventForm(data?.event),
}

export function meta({ loaderData }: Route.MetaArgs) {
  return adminMeta(handle.trail(loaderData))
}

export async function loader({ params }: Route.LoaderArgs) {
  assertUuidParams(params.id)

  const eventId = params.id
  if (!eventId) return { event: undefined }
  const result = await getAdminEventById({ eventId })

  if (!result.success) {
    return { event: undefined }
  }

  return { event: result.data }
}

const AdminCreateEditEvent = ({ loaderData }: Route.ComponentProps) => {
  const { event } = loaderData
  return (
    <>
      {event ? (
        <h1>{adminEventsCopy.createEdit.editTitle}</h1>
      ) : (
        <h1>{adminEventsCopy.createEdit.createTitle}</h1>
      )}

      <EventForm event={event} />
    </>
  )
}

export default AdminCreateEditEvent
