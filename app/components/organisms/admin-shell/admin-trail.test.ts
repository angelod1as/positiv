import { describe, expect, it } from "vitest"
import { adminMenuCopy } from "~/copy/admin"
import paths from "~/lib/paths"
import { adminMeta, adminTrail } from "./admin-trail"

const {
  admin: {
    ADMIN_PARTICIPANTS,
    ADMIN_VIEW_PARTICIPANT,
    events: { ADMIN_EVENTS, ADMIN_VIEW_EVENT, ADMIN_EVENT_SURVEY },
  },
} = paths
const { sections, crumbs } = adminMenuCopy

describe("adminTrail", () => {
  it("names a menu section on its own", () => {
    expect(adminTrail.section("feedbacks")).toEqual([
      { label: sections.feedbacks },
    ])
  })

  it("leads an event back to the events", () => {
    expect(adminTrail.event({ id: "e1", title: "Festa" })).toEqual([
      { label: sections.events, to: ADMIN_EVENTS },
      { label: "Festa" },
    ])
  })

  it("leads an event's participant back through the event", () => {
    expect(
      adminTrail.eventParticipant({
        eventId: "e1",
        eventTitle: "Festa",
        name: "Ana",
      }),
    ).toEqual([
      { label: sections.events, to: ADMIN_EVENTS },
      { label: "Festa", to: ADMIN_VIEW_EVENT("e1") },
      { label: "Ana" },
    ])
  })

  it("leads one person's survey answers back to the event's survey", () => {
    expect(
      adminTrail.eventSurveyResponse({
        eventId: "e1",
        eventTitle: "Festa",
        name: "Ana",
      }),
    ).toEqual([
      { label: sections.events, to: ADMIN_EVENTS },
      { label: "Festa", to: ADMIN_VIEW_EVENT("e1") },
      { label: crumbs.survey, to: ADMIN_EVENT_SURVEY("e1") },
      { label: "Ana" },
    ])
  })

  it("tells creating an event from editing one", () => {
    expect(adminTrail.eventForm(undefined)).toEqual([
      { label: sections.events, to: ADMIN_EVENTS },
      { label: crumbs.createEvent },
    ])
    expect(adminTrail.eventForm({ id: "e1", title: "Festa" })).toEqual([
      { label: sections.events, to: ADMIN_EVENTS },
      { label: "Festa", to: ADMIN_VIEW_EVENT("e1") },
      { label: crumbs.editEvent },
    ])
  })

  it("leads a profile and its Likert answers back to the profiles", () => {
    expect(adminTrail.profile({ name: "Ana" })).toEqual([
      { label: sections.profiles, to: ADMIN_PARTICIPANTS },
      { label: "Ana" },
    ])
    expect(adminTrail.likert({ profileId: "p1", name: "Ana" })).toEqual([
      { label: sections.profiles, to: ADMIN_PARTICIPANTS },
      { label: "Ana", to: ADMIN_VIEW_PARTICIPANT("p1") },
      { label: crumbs.likert },
    ])
  })

  it("never leaves a crumb blank when a name or title is missing", () => {
    expect(adminTrail.event({ id: "e1", title: null })).toEqual([
      { label: sections.events, to: ADMIN_EVENTS },
      { label: crumbs.unnamedEvent },
    ])
    expect(adminTrail.profile({ name: "" })).toEqual([
      { label: sections.profiles, to: ADMIN_PARTICIPANTS },
      { label: crumbs.unnamedProfile },
    ])
  })
})

describe("adminMeta", () => {
  it("titles the browser tab after the whole trail", () => {
    expect(adminMeta(adminTrail.event({ id: "e1", title: "Festa" }))).toEqual([
      { title: "Admin · Eventos · Festa | Positiv Party" },
      { property: "og:title", content: "Admin · Eventos · Festa | Positiv Party" },
    ])
  })
})
