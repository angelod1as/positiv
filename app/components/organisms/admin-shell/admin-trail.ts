import { adminMenuCopy } from "~/copy/admin"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"

const {
  admin: {
    ADMIN_PARTICIPANTS,
    ADMIN_VIEW_PARTICIPANT,
    events: { ADMIN_EVENTS, ADMIN_VIEW_EVENT },
  },
} = paths
const { sections, crumbs } = adminMenuCopy

/** One step of the path an admin page shows above its content. */
export type Crumb = { label: string; to?: string }
export type AdminSection = keyof typeof sections

type EventLike = { id: string; title?: string | null }

const eventsCrumb: Crumb = { label: sections.events, to: ADMIN_EVENTS }
const profilesCrumb: Crumb = { label: sections.profiles, to: ADMIN_PARTICIPANTS }

// A page whose name or title is still empty falls back to its section, so a
// crumb or a tab title is never blank.
const named = (value: string | null | undefined, fallback: string) =>
  value?.trim() || fallback

/**
 * The path of each admin page, from its menu section down to the page itself.
 * The same trail feeds the breadcrumb and the browser tab title.
 */
export const adminTrail = {
  section: (section: AdminSection): Crumb[] => [{ label: sections[section] }],
  event: (event: EventLike): Crumb[] => [
    eventsCrumb,
    { label: named(event.title, sections.events) },
  ],
  eventForm: (event: EventLike | undefined): Crumb[] =>
    event
      ? [
          eventsCrumb,
          {
            label: named(event.title, sections.events),
            to: ADMIN_VIEW_EVENT(event.id),
          },
          { label: crumbs.editEvent },
        ]
      : [eventsCrumb, { label: crumbs.createEvent }],
  eventParticipant: ({
    eventId,
    eventTitle,
    name,
  }: {
    eventId: string
    eventTitle?: string | null
    name?: string | null
  }): Crumb[] => [
    eventsCrumb,
    { label: named(eventTitle, sections.events), to: ADMIN_VIEW_EVENT(eventId) },
    { label: named(name, sections.profiles) },
  ],
  profile: ({ name }: { name?: string | null }): Crumb[] => [
    profilesCrumb,
    { label: named(name, sections.profiles) },
  ],
  likert: ({
    profileId,
    name,
  }: {
    profileId: string
    name?: string | null
  }): Crumb[] => [
    profilesCrumb,
    {
      label: named(name, sections.profiles),
      to: ADMIN_VIEW_PARTICIPANT(profileId),
    },
    { label: crumbs.likert },
  ],
}

/** The browser tab title of an admin page: "Admin · Eventos · Festa". */
export function adminMeta(trail: Crumb[]) {
  return createMetaArray(
    [adminMenuCopy.title, ...trail.map(({ label }) => label)].join(" · "),
  )
}

/**
 * What an admin route hands the layout through `handle`, so the layout can
 * draw the breadcrumb from the page's own loader data.
 */
export type AdminHandle<Data = unknown> = {
  trail: (data: Data | undefined) => Crumb[]
}
