import { describe, expect, it, beforeEach, afterEach } from "vitest"
import { setupIntegrationTest, cleanupAfterTest } from "~/test/integration-setup"
import { clearParticipantsForProfiles, createTestEvent, createTestEventParticipant, createTestPayment, createTestProfile } from "~/test/db-test-utils"
import {
  getParticipantFullEventHistory,
  findProfileIdForAdminLookup,
  getAllProfiles,
  getProfileById,
  updateProfileApprovalStatus,
  updateProfileAdminNotes,
} from "~/business/profile/profiles.server"
import {
  updateEventParticipantById,
  getProfileWithExtraDataById,
  getEventParticipantHistoryById,
  getProfilesWithExtraDataById,
  getRejectedEventParticipants,
} from "~/business/application/event-participants.server"
import type { ProfileApprovedToAttendStatus } from "~types/database/entities.types"
import { getEventsForDashboard } from "~/business/event/event.server"

describe("getParticipantFullEventHistory - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()
    
    // Clear any existing event participants for test profiles
    // This ensures tests start with a clean slate
    await clearParticipantsForProfiles(kysely, "test-%")
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should return participant event history for a given profile", async () => {
    // Create a test profile for this test
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-history-user@example.com",
      full_name: "Test History User"
    })

    const event1 = await createTestEvent(tracker, kysely, {
      title: "Test Event 1",
      emoji: "🎉",
      location: "Test Location 1",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 10000,
      total_spots: 50
    })

    const event2 = await createTestEvent(tracker, kysely, {
      title: "Test Event 2",
      emoji: "🎭",
      location: "Test Location 2",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 15000,
      total_spots: 30
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event1.id,
      application_status: "finalised",
      attendance_status: "attended",
      admin_general_notes: "Test notes for event 1"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event2.id,
      application_status: "finalised",
      attendance_status: "not-attended"
    })

    // Test the function
    const result = await getParticipantFullEventHistory({
      profileId: profile.id,
      excludeEventId: undefined
    })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      expect(Array.isArray(result.data)).toBe(true)
      expect(result.data).toHaveLength(2)
      
      // Verify the structure of returned data
      const firstEvent = result.data[0]
      expect(firstEvent).toHaveProperty("id")
      expect(firstEvent).toHaveProperty("profile_id", profile.id)
      expect(firstEvent).toHaveProperty("event_id")
      expect(firstEvent).toHaveProperty("event_title")
      expect(firstEvent).toHaveProperty("event_emoji")
      expect(firstEvent).toHaveProperty("time_event_start")
      expect(firstEvent).toHaveProperty("application_status", "finalised")
      expect(firstEvent).toHaveProperty("attendance_status")
      expect(firstEvent).toHaveProperty("admin_general_notes")
    }
  })

  it("hands the payment totals over in cents, from the ledger", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-payment-cents@example.com",
      full_name: "Payment Cents User",
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Payment Cents Event",
      event_status: "Completed",
      time_event_start: new Date("2025-07-01T19:00:00Z").toISOString(),
      ticket_price: 15000,
      total_spots: 10,
    })

    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
    })
    await createTestPayment(tracker, kysely, {
      event_participant_id: participant.id,
      base_amount: 15000,
      amount: 15000,
    })

    const result = await getParticipantFullEventHistory({
      profileId: profile.id,
      excludeEventId: undefined,
    })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      expect(result.data[0].paid_gross).toBe(15000)
      expect(result.data[0].net).toBe(15000)
      expect(result.data[0].ticket_price).toBe(15000)
    }
  })

  it("should return ALL registrations including cancelled applications", async () => {
    // This test verifies that getParticipantFullEventHistory returns ALL registrations,
    // not just those where is_user_applied = true (fixing POS-238)

    // Create a test profile
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-all-registrations@example.com",
      full_name: "Test All Registrations User"
    })

    const event1 = await createTestEvent(tracker, kysely, {
      title: "Event with User Application",
      emoji: "📝",
      location: "Location 1",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 10000,
      total_spots: 50
    })

    const event2 = await createTestEvent(tracker, kysely, {
      title: "Event Cancelled Application",
      emoji: "👤",
      location: "Location 2",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 15000,
      total_spots: 30
    })

    const event3 = await createTestEvent(tracker, kysely, {
      title: "Event No Show",
      emoji: "❌",
      location: "Location 3",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 10000,
      total_spots: 40
    })

    // Create participants with different scenarios
    // 1. User applied and attended
    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event1.id,
      is_user_applied: true,
      application_status: "finalised",
      attendance_status: "attended",
      admin_general_notes: "Participated actively"
    })

    // 2. Cancelled application (is_user_applied = false) - THIS SHOULD BE INCLUDED
    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event2.id,
      is_user_applied: false, // Cancelled
      application_status: "finalised",
      attendance_status: "attended",
      admin_general_notes: "Cancelled before the event"
    })

    // 3. User applied but didn't attend - THIS SHOULD BE INCLUDED
    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event3.id,
      is_user_applied: true,
      application_status: "finalised",
      attendance_status: "not-attended",
      admin_general_notes: "Was interviewed but didn't show up"
    })

    // Test the function
    const result = await getParticipantFullEventHistory({
      profileId: profile.id,
      excludeEventId: undefined
    })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      // IMPORTANT: Should return ALL 3 registrations, not just where is_user_applied = true
      expect(result.data).toHaveLength(3)

      // Verify all events are included
      const eventTitles = result.data.map(e => e.event_title)
      expect(eventTitles).toContain("Event with User Application")
      expect(eventTitles).toContain("Event Cancelled Application")
      expect(eventTitles).toContain("Event No Show")

      // Verify admin notes are preserved even for no-shows
      const noShowEvent = result.data.find(e => e.event_title === "Event No Show")
      expect(noShowEvent?.admin_general_notes).toBe("Was interviewed but didn't show up")

      // Verify the cancelled application is included
      const cancelledEvent = result.data.find(e => e.event_title === "Event Cancelled Application")
      expect(cancelledEvent?.admin_general_notes).toBe("Cancelled before the event")
    }
  })

  it("should exclude the current event from history", async () => {
    // Create a test profile instead of relying on seeded data
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-exclude-event@example.com",
      full_name: "Test Exclude Event User"
    })

    const event1 = await createTestEvent(tracker, kysely, {
      title: "Event to Include",
      emoji: "✅",
      location: "Location 1",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 10000,
      total_spots: 50
    })

    const eventToExclude = await createTestEvent(tracker, kysely, {
      title: "Event to Exclude",
      emoji: "❌",
      location: "Location 2",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 15000,
      total_spots: 30
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event1.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: eventToExclude.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    const result = await getParticipantFullEventHistory({
      profileId: profile.id,
      excludeEventId: eventToExclude.id
    })

    if (result.success) {
      expect(result.data).toHaveLength(1)
      const hasExcludedEvent = result.data.some(
        (event) => event.event_id === eventToExclude.id
      )
      expect(hasExcludedEvent).toBe(false)
      expect(result.data[0].event_title).toBe("Event to Include")
    }
  })

  it("should order events by date descending (most recent first)", async () => {
    // Create a test profile instead of relying on seeded data
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-order-events@example.com",
      full_name: "Test Order Events User"
    })

    // Create events with different dates
    const olderEvent = await createTestEvent(tracker, kysely, {
      title: "Older Event",
      emoji: "📅",
      location: "Location 1",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(), // 10 days from now
      time_event_end: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 10000,
      total_spots: 50
    })

    const newerEvent = await createTestEvent(tracker, kysely, {
      title: "Newer Event",
      emoji: "🆕",
      location: "Location 2",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days from now
      time_event_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 15000,
      total_spots: 30
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: olderEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: newerEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    const result = await getParticipantFullEventHistory({
      profileId: profile.id,
      excludeEventId: undefined
    })

    if (result.success && result.data.length > 1) {
      // Check that events are ordered by date descending
      expect(result.data[0].event_title).toBe("Newer Event")
      expect(result.data[1].event_title).toBe("Older Event")
      
      for (let i = 0; i < result.data.length - 1; i++) {
        const currentDate = new Date(result.data[i].time_event_start)
        const nextDate = new Date(result.data[i + 1].time_event_start)
        expect(currentDate.getTime()).toBeGreaterThanOrEqual(nextDate.getTime())
      }
    }
  })

  it("should handle profile with no event history", async () => {
    // Create a test profile instead of relying on seeded data
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-no-events@example.com",
      full_name: "Test No Events User"
    })

    const result = await getParticipantFullEventHistory({
      profileId: profile.id,
      excludeEventId: undefined
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toHaveLength(0)
    }
  })
})

describe("getProfileWithExtraDataById - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()

    await clearParticipantsForProfiles(kysely, "test-%")
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should fetch profile data using profileId and eventId", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-profile-lookup@example.com",
      full_name: "Test Profile Lookup"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event for Profile",
      emoji: "🔍",
      location: "Test Location",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 10000,
      total_spots: 50
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true,
      application_status: "finalised",
      attendance_status: "pending"
    })

    const result = await getProfileWithExtraDataById({
      profileId: profile.id,
      eventId: event.id
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toBeDefined()
      expect(result.data.profile_id).toBe(profile.id)
      expect(result.data.event_id).toBe(event.id)
      expect(result.data.full_name).toBe("Test Profile Lookup")
    }
  })

  it("should return error when profile has no registration for event", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-no-registration@example.com",
      full_name: "Test No Registration"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event No Registration",
      emoji: "❌",
      location: "Test Location",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 10000,
      total_spots: 50
    })

    const result = await getProfileWithExtraDataById({
      profileId: profile.id,
      eventId: event.id
    })

    expect(result.success).toBe(false)
  })
})

describe("getEventParticipantHistoryById - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()

    await clearParticipantsForProfiles(kysely, "test-%")
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("hands the payment totals over in cents, like its sibling does", async () => {
    // It returns the same `ParticipantVsEvent` shape as
    // getParticipantFullEventHistory. Two functions with one return type and
    // two different units is how the next caller gets it wrong.
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-history-lookup-cents@example.com",
      full_name: "Payment Cents Lookup",
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Payment Cents Lookup Event",
      event_status: "Completed",
      time_event_start: new Date("2025-07-01T19:00:00Z").toISOString(),
      ticket_price: 15000,
      total_spots: 10,
    })

    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
    })
    await createTestPayment(tracker, kysely, {
      event_participant_id: participant.id,
      base_amount: 15000,
      amount: 15000,
    })

    const result = await getEventParticipantHistoryById({
      profileId: profile.id,
      eventId: event.id,
    })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      expect(result.data[0].paid_gross).toBe(15000)
      expect(result.data[0].net).toBe(15000)
    }
  })

  it("should fetch event participant history using profileId and eventId", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-history-lookup@example.com",
      full_name: "Test History Lookup"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event History",
      emoji: "📜",
      location: "Test Location",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 10000,
      total_spots: 50
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true,
      application_status: "finalised",
      attendance_status: "attended",
      admin_general_notes: "Great participant"
    })

    const result = await getEventParticipantHistoryById({
      profileId: profile.id,
      eventId: event.id
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(Array.isArray(result.data)).toBe(true)
      expect(result.data).toHaveLength(1)
      expect(result.data[0].profile_id).toBe(profile.id)
      expect(result.data[0].event_id).toBe(event.id)
      expect(result.data[0].event_title).toBe("Test Event History")
      expect(result.data[0].admin_general_notes).toBe("Great participant")
    }
  })

  it("should return empty array when profile has no registration for event", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-no-history@example.com",
      full_name: "Test No History"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event No History",
      emoji: "🚫",
      location: "Test Location",
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      ticket_price: 10000,
      total_spots: 50
    })

    const result = await getEventParticipantHistoryById({
      profileId: profile.id,
      eventId: event.id
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toHaveLength(0)
    }
  })
})

describe("updateEventParticipantById - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()
    // Clear existing test data
    await kysely
      .deleteFrom("event_participants")
      .where("profile_id", "in", (eb) =>
        eb.selectFrom("profiles").select("id").where("email", "like", "test-flag-%")
      )
      .execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should update event participant fields when participant has flag set", async () => {
    // Create test data
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-flag-participant@example.com",
      full_name: "Test Flag Participant",
      flag: "yellow",
      flag_notes: "Test warning note"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event with Flags",
      time_event_start: new Date().toISOString()
    })

    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true,
      attendance_status: "pending"
    })

    // Test updating a field when participant has flag
    const result = await updateEventParticipantById({
      id: participant.id,
      profile_id: profile.id,
      intent: "update-event-participant",
      attendance_status: "attended"
    })

    expect(result.success).toBe(true)

    // Verify the update
    const updatedParticipant = await kysely
      .selectFrom("event_participants")
      .selectAll()
      .where("id", "=", participant.id)
      .executeTakeFirst()

    expect(updatedParticipant?.attendance_status).toBe("attended")
  })

  it("should fail when updating participant with flag but without flag_notes", async () => {
    // Create test data
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-flag-fail@example.com",
      full_name: "Test Flag Fail",
      flag: "none"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event Flag Fail",
      time_event_start: new Date().toISOString()
    })

    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true
    })

    // Test updating flag without flag_notes
    const result = await updateEventParticipantById({
      id: participant.id,
      profile_id: profile.id,
      intent: "update-event-participant",
      flag: "yellow"
    })

    expect(result.success).toBe(false)
    expect(result.errors).toBeDefined()
  })

  it("should successfully update attendance_status for participant with existing flag", async () => {
    // Create test data with flag
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-attendance-flag@example.com",
      full_name: "Test Attendance Flag",
      flag: "red",
      flag_notes: "Important participant note"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event Attendance",
      time_event_start: new Date().toISOString()
    })

    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true,
      attendance_status: "pending"
    })

    // Test updating attendance_status only
    const result = await updateEventParticipantById({
      id: participant.id,
      profile_id: profile.id,
      intent: "update-event-participant",
      attendance_status: "attended"
    })

    // This used to fail but now should succeed with the fix
    expect(result.success).toBe(true)

    // Verify the update
    const updatedParticipant = await kysely
      .selectFrom("event_participants")
      .selectAll()
      .where("id", "=", participant.id)
      .executeTakeFirst()

    expect(updatedParticipant?.attendance_status).toBe("attended")
  })

  it("should create and update profile with gray flag successfully", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-flag-gray@example.com",
      full_name: "Test Gray Flag",
      flag: "gray",
      flag_notes: "Previously had red flag for behavior in 2023. Cleared after 1 year of good behavior."
    })

    expect(profile.flag).toBe("gray")
    expect(profile.flag_notes).toContain("Previously had red flag")

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event Gray Flag",
      time_event_start: new Date().toISOString()
    })

    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true,
      attendance_status: "pending"
    })

    const result = await updateEventParticipantById({
      id: participant.id,
      profile_id: profile.id,
      intent: "update-event-participant",
      attendance_status: "attended",
      flag: "gray",
      flag_notes: "Previously had red flag for behavior in 2023. Cleared after 1 year of good behavior."
    })

    expect(result.success).toBe(true)

    const updatedProfile = await kysely
      .selectFrom("profiles")
      .selectAll()
      .where("id", "=", profile.id)
      .executeTakeFirst()

    expect(updatedProfile?.flag).toBe("gray")
    expect(updatedProfile?.flag_notes).toContain("Previously had red flag")
  })

  it("should require flag_notes when setting gray flag", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-flag-gray-validation@example.com",
      full_name: "Test Gray Flag No Notes",
      flag: "none"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event Gray Flag Validation",
      time_event_start: new Date().toISOString()
    })

    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true
    })

    const result = await updateEventParticipantById({
      id: participant.id,
      profile_id: profile.id,
      intent: "update-event-participant",
      flag: "gray"
    })

    expect(result.success).toBe(false)
    expect(result.errors).toBeDefined()
  })
})

describe("getProfilesWithExtraDataById - Event Count and Last Event - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()

    await kysely
      .deleteFrom("event_participants")
      .where("profile_id", "in", (eb) =>
        eb.selectFrom("profiles").select("id").where("email", "like", "test-event-count-%")
      )
      .execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should calculate attended events count excluding current event", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-event-count-1@example.com",
      full_name: "Test Event Count User"
    })

    const completedEvent1 = await createTestEvent(tracker, kysely, {
      title: "Completed Event 1",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
    })

    const completedEvent2 = await createTestEvent(tracker, kysely, {
      title: "Completed Event 2",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvent1.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvent2.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "finalised",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant).toBeDefined()
      expect(participant?.attended_events_count).toBe(2)
    }
  })

  it("should exclude cancelled events from count", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-event-count-cancelled@example.com",
      full_name: "Test Cancelled Events"
    })

    const completedEvent = await createTestEvent(tracker, kysely, {
      title: "Completed Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
    })

    const cancelledEvent = await createTestEvent(tracker, kysely, {
      title: "Cancelled Event",
      event_status: "Cancelled",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: cancelledEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant?.attended_events_count).toBe(1)
    }
  })

  it("should only count attended and finalised events", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-event-count-status@example.com",
      full_name: "Test Event Status"
    })

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    const attendedEvent = await createTestEvent(tracker, kysely, {
      title: "Attended Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
    })

    const notAttendedEvent = await createTestEvent(tracker, kysely, {
      title: "Not Attended Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: attendedEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: notAttendedEvent.id,
      application_status: "finalised",
      attendance_status: "not-attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant?.attended_events_count).toBe(1)
    }
  })

  it("should return most recent attended event as last event", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last-event@example.com",
      full_name: "Test Last Event"
    })

    const olderEvent = await createTestEvent(tracker, kysely, {
      title: "Older Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
    })

    const recentEvent = await createTestEvent(tracker, kysely, {
      title: "Most Recent Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: olderEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: recentEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant?.last_attended_event_title).toBe("Most Recent Event")
      expect(participant?.last_attended_event_date).toBeDefined()
      expect(participant?.last_attended_event_id).toBe(recentEvent.id)
    }
  })

  it("should return null for last event when no previous events exist", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-no-last-event@example.com",
      full_name: "Test No Last Event"
    })

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "First Event Ever",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant?.attended_events_count).toBe(0)
      expect(participant?.last_attended_event_title).toBeNull()
      expect(participant?.last_attended_event_date).toBeNull()
      expect(participant?.last_attended_event_id).toBeNull()
    }
  })

  it("should leave an attended current event out of the count and the last event", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-event-count-attended-current@example.com",
      full_name: "Test Attended Current Event"
    })

    const previousEvent = await createTestEvent(tracker, kysely, {
      title: "Previous Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
    })

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Attended Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: previousEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant).toBeDefined()
      expect(participant?.attended_events_count).toBe(1)
      expect(participant?.last_attended_event_title).toBe("Previous Event")
      expect(new Date(participant?.last_attended_event_date ?? "").getTime()).toBe(
        new Date(previousEvent.time_event_start ?? "").getTime()
      )
      expect(participant?.last_attended_event_id).toBe(previousEvent.id)
    }
  })
})

describe("Computed fields: last_attended_events_count - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()

    await kysely
      .deleteFrom("event_participants")
      .where("profile_id", "in", (eb) =>
        eb.selectFrom("profiles").select("id").where("email", "like", "test-last6-%")
      )
      .execute()

    await kysely
      .deleteFrom("profiles")
      .where("email", "like", "test-last6-%")
      .execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should count attendance in last 6 completed events correctly (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-count@example.com",
      full_name: "Test Last 6 Count"
    })

    // Create 8 completed events (only most recent 6 should be considered)
    const completedEvents = []
    for (let i = 0; i < 8; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `Completed Event ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (8 - i) * 24 * 60 * 60 * 1000).toISOString()
      })
      completedEvents.push(event)
    }

    // Current event (not completed)
    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    // Attend events: 1, 2 (old, outside last 6), 3, 4, 6, 8 (4 of these are in the last 6)
    // Events sorted by time_event_start desc: 8, 7, 6, 5, 4, 3, 2, 1
    // Last 6 (excluding current): 8, 7, 6, 5, 4, 3
    // Attended among last 6: 8, 6, 4, 3 → count = 4
    const attendedIndices = [0, 1, 2, 3, 5, 7] // events 1, 2, 3, 4, 6, 8
    for (const idx of attendedIndices) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: completedEvents[idx].id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant).toBeDefined()
      // Last 6 completed events (excl current): events 8, 7, 6, 5, 4, 3
      // Attended among those: 8, 6, 4, 3 → 4
      expect(participant?.last_attended_events_count).toBe(4)
    }
  })

  it("should return 0 when profile didn't attend any of the last 6 (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-zero@example.com",
      full_name: "Test Last 6 Zero"
    })

    // Create 6 completed events
    for (let i = 0; i < 6; i++) {
      await createTestEvent(tracker, kysely, {
        title: `Completed Event ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (60 - i * 10) * 24 * 60 * 60 * 1000).toISOString()
      })
    }

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant?.last_attended_events_count).toBe(0)
    }
  })

  it("should only consider Completed events for the last 6 pool (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-completed-only@example.com",
      full_name: "Test Last 6 Completed Only"
    })

    // Create 3 completed events
    const completed1 = await createTestEvent(tracker, kysely, {
      title: "Completed 1",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    const completed2 = await createTestEvent(tracker, kysely, {
      title: "Completed 2",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString()
    })

    // Create non-completed events (should NOT be in the pool)
    const openEvent = await createTestEvent(tracker, kysely, {
      title: "Open Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    })

    const cancelledEvent = await createTestEvent(tracker, kysely, {
      title: "Cancelled Event",
      event_status: "Cancelled",
      time_event_start: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
    })

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    // Attend all events
    for (const event of [completed1, completed2, openEvent, cancelledEvent]) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: event.id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      // Only 2 completed events exist in the pool, attended both
      expect(participant?.last_attended_events_count).toBe(2)
    }
  })

  it("should handle fewer than 6 total completed events gracefully (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-fewer@example.com",
      full_name: "Test Last 6 Fewer"
    })

    // Only 3 completed events
    const events = []
    for (let i = 0; i < 3; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `Completed Event ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (30 - i * 10) * 24 * 60 * 60 * 1000).toISOString()
      })
      events.push(event)
    }

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    // Attend 2 out of 3
    for (let i = 0; i < 2; i++) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: events[i].id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant?.last_attended_events_count).toBe(2)
    }
  })

  it("should exclude the current event from the pool and count (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-exclude-current@example.com",
      full_name: "Test Last 6 Exclude Current"
    })

    const completedEvent = await createTestEvent(tracker, kysely, {
      title: "Completed Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    // Current event is also completed — should be excluded from pool
    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Completed Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      is_user_applied: true,
      application_status: "finalised",
      attendance_status: "attended"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      // Current event excluded: only 1 completed event in pool, attended it
      expect(participant?.last_attended_events_count).toBe(1)
    }
  })

  it("should keep the current event from taking a slot in the last 6 pool (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-current-takes-no-slot@example.com",
      full_name: "Test Last 6 Current Takes No Slot"
    })

    const previousEvents = []
    for (let i = 0; i < 6; i++) {
      previousEvents.push(
        await createTestEvent(tracker, kysely, {
          title: `Previous Event ${i}`,
          event_status: "Completed",
          time_event_start: new Date(Date.now() - (2 + i) * 24 * 60 * 60 * 1000).toISOString()
        })
      )
    }

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Current Newest Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
    })

    // The oldest of the six stays in the pool only while the current event
    // does not take a slot in it
    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: previousEvents[5].id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      is_user_applied: true,
      application_status: "finalised",
      attendance_status: "attended"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant?.last_attended_events_count).toBe(1)
    }
  })

  it("should calculate last_attended_events_count correctly in global scope (getAllProfiles)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-global@example.com",
      full_name: "Test Last 6 Global"
    })

    // Create 8 completed events
    const completedEvents = []
    for (let i = 0; i < 8; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `Global Completed ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (8 - i) * 24 * 60 * 60 * 1000).toISOString()
      })
      completedEvents.push(event)
    }

    // Attend events 1, 2, 3, 5, 7 (indices 0, 1, 2, 4, 6)
    // Sorted desc: 8, 7, 6, 5, 4, 3, 2, 1
    // Last 6: 8, 7, 6, 5, 4, 3
    // Attended among last 6: 7, 5, 3 → 3
    const attendedIndices = [0, 1, 2, 4, 6]
    for (const idx of attendedIndices) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: completedEvents[idx].id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    const result = await getAllProfiles()

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const foundProfile = result.data.find(p => p.id === profile.id)
      expect(foundProfile).toBeDefined()
      expect(foundProfile?.last_attended_events_count).toBe(3)
    }
  })

  it("should calculate last_attended_events_count correctly in getProfileById", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-profile-by-id@example.com",
      full_name: "Test Last 6 Profile By Id"
    })

    // Create 8 completed events
    const completedEvents = []
    for (let i = 0; i < 8; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `ById Completed ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (8 - i) * 24 * 60 * 60 * 1000).toISOString()
      })
      completedEvents.push(event)
    }

    // Attend events 1, 2, 3, 5, 7 (indices 0, 1, 2, 4, 6)
    // Last 6 desc: 8, 7, 6, 5, 4, 3
    // Attended among last 6: 7, 5, 3 → 3
    const attendedIndices = [0, 1, 2, 4, 6]
    for (const idx of attendedIndices) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: completedEvents[idx].id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    const result = await getProfileById({ profileId: profile.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      expect(result.data.last_attended_events_count).toBe(3)
    }
  })

  it("should stop counting at a completed rodizio skip (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-rodizio-reset@example.com",
      full_name: "Test Last 6 Rodizio Reset"
    })

    // 6 completed events, oldest first. They sit in the last few days on
    // purpose: the pool of 6 is global, so older events would let seeded
    // events take a slot
    const completedEvents = []
    for (let i = 0; i < 6; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `Rodizio Reset Completed ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (6 - i) * 24 * 60 * 60 * 1000).toISOString()
      })
      completedEvents.push(event)
    }

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Rodizio Reset Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    // Attended events 1, 2, 4 and 6; rodizio skip on event 3
    for (const idx of [0, 1, 3, 5]) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: completedEvents[idx].id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvents[2].id,
      application_status: "finalised",
      attendance_status: "skipped",
      was_selected_for_rotation: true
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      // Counting restarts after event 3: only events 4 and 6 count
      expect(participant?.last_attended_events_count).toBe(2)
    }
  })

  it("should use the most recent rodizio skip as the reset point (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-rodizio-latest@example.com",
      full_name: "Test Last 6 Rodizio Latest"
    })

    const completedEvents = []
    for (let i = 0; i < 6; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `Rodizio Latest Completed ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (6 - i) * 24 * 60 * 60 * 1000).toISOString()
      })
      completedEvents.push(event)
    }

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Rodizio Latest Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    // Attended events 1, 3, 5 and 6; rodizio skips on events 2 and 4
    for (const idx of [0, 2, 4, 5]) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: completedEvents[idx].id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    for (const idx of [1, 3]) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: completedEvents[idx].id,
        application_status: "finalised",
        attendance_status: "skipped",
        was_selected_for_rotation: true
      })
    }

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      // Latest skip is event 4: only events 5 and 6 count
      expect(participant?.last_attended_events_count).toBe(2)
    }
  })

  it("should not reset while the rodizio event is not Completed (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-rodizio-pending-event@example.com",
      full_name: "Test Last 6 Rodizio Pending Event"
    })

    for (let i = 0; i < 3; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `Rodizio Pending Completed ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (3 - i) * 24 * 60 * 60 * 1000).toISOString()
      })

      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: event.id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    // The rodizio happens on the event being looked at, which has not happened yet
    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Rodizio Pending Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "finalised",
      attendance_status: "skipped",
      was_selected_for_rotation: true
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant?.last_attended_events_count).toBe(3)
    }
  })

  it("should not reset when the person was selected for rotation but attended (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-rodizio-attended@example.com",
      full_name: "Test Last 6 Rodizio Attended"
    })

    const completedEvents = []
    for (let i = 0; i < 3; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `Rodizio Attended Completed ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (3 - i) * 24 * 60 * 60 * 1000).toISOString()
      })
      completedEvents.push(event)
    }

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Rodizio Attended Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    for (const [idx, event] of completedEvents.entries()) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: event.id,
        application_status: "finalised",
        attendance_status: "attended",
        was_selected_for_rotation: idx === 1
      })
    }

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant?.last_attended_events_count).toBe(3)
    }
  })

  it("should ignore a rodizio older than the last 6 completed events (event-scoped)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-rodizio-old@example.com",
      full_name: "Test Last 6 Rodizio Old"
    })

    const completedEvents = []
    for (let i = 0; i < 8; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `Rodizio Old Completed ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (8 - i) * 24 * 60 * 60 * 1000).toISOString()
      })
      completedEvents.push(event)
    }

    const currentEvent = await createTestEvent(tracker, kysely, {
      title: "Rodizio Old Current Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    // Rodizio on event 1, which sits outside the last 6 (pool is events 3 to 8)
    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvents[0].id,
      application_status: "finalised",
      attendance_status: "skipped",
      was_selected_for_rotation: true
    })

    for (const idx of [2, 3, 4, 5, 6, 7]) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: completedEvents[idx].id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: currentEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: currentEvent.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const participant = result.data.find(p => p.profile_id === profile.id)
      expect(participant?.last_attended_events_count).toBe(6)
    }
  })

  it("should stop counting at a completed rodizio skip in global scope (getAllProfiles)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-rodizio-global@example.com",
      full_name: "Test Last 6 Rodizio Global"
    })

    const completedEvents = []
    for (let i = 0; i < 6; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `Rodizio Global Completed ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (6 - i) * 24 * 60 * 60 * 1000).toISOString()
      })
      completedEvents.push(event)
    }

    // Attended events 1, 2, 5 and 6; rodizio skip on event 4
    for (const idx of [0, 1, 4, 5]) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: completedEvents[idx].id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvents[3].id,
      application_status: "finalised",
      attendance_status: "skipped",
      was_selected_for_rotation: true
    })

    const result = await getAllProfiles()

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const foundProfile = result.data.find(p => p.id === profile.id)
      expect(foundProfile?.last_attended_events_count).toBe(2)
    }
  })

  it("should stop counting at a completed rodizio skip in getProfileById", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-last6-rodizio-by-id@example.com",
      full_name: "Test Last 6 Rodizio By Id"
    })

    const completedEvents = []
    for (let i = 0; i < 6; i++) {
      const event = await createTestEvent(tracker, kysely, {
        title: `Rodizio ById Completed ${i + 1}`,
        event_status: "Completed",
        time_event_start: new Date(Date.now() - (6 - i) * 24 * 60 * 60 * 1000).toISOString()
      })
      completedEvents.push(event)
    }

    for (const idx of [0, 1, 4, 5]) {
      await createTestEventParticipant(tracker, kysely, {
        profile_id: profile.id,
        event_id: completedEvents[idx].id,
        application_status: "finalised",
        attendance_status: "attended"
      })
    }

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvents[3].id,
      application_status: "finalised",
      attendance_status: "skipped",
      was_selected_for_rotation: true
    })

    const result = await getProfileById({ profileId: profile.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      expect(result.data.last_attended_events_count).toBe(2)
    }
  })
})

describe("getProfilesWithExtraDataById - Rejected Participants - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()

    await kysely
      .deleteFrom("event_participants")
      .where("profile_id", "in", (eb) =>
        eb.selectFrom("profiles").select("id").where("email", "like", "test-rejected-%")
      )
      .execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should exclude rejected profiles from event participants", async () => {
    const rejectedProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-rejected-profile@example.com",
      full_name: "Rejected Profile",
      approved_to_attend: "rejected"
    })

    const approvedProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-rejected-approved@example.com",
      full_name: "Approved Profile",
      approved_to_attend: "approved"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event Rejected Filter",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: rejectedProfile.id,
      event_id: event.id,
      is_user_applied: true,
      application_status: "pending",
      attendance_status: "pending"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: approvedProfile.id,
      event_id: event.id,
      is_user_applied: true,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: event.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const rejectedParticipant = result.data.find(p => p.profile_id === rejectedProfile.id)
      const approvedParticipant = result.data.find(p => p.profile_id === approvedProfile.id)
      expect(rejectedParticipant).toBeUndefined()
      expect(approvedParticipant).toBeDefined()
    }
  })

  it("should include pending and approved_with_reservations profiles", async () => {
    const pendingProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-rejected-pending@example.com",
      full_name: "Pending Profile",
      approved_to_attend: "pending"
    })

    const reservationsProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-rejected-reservations@example.com",
      full_name: "Reservations Profile",
      approved_to_attend: "approved_with_reservations"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Event Non-Rejected",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: pendingProfile.id,
      event_id: event.id,
      is_user_applied: true,
      application_status: "pending",
      attendance_status: "pending"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: reservationsProfile.id,
      event_id: event.id,
      is_user_applied: true,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getProfilesWithExtraDataById({ eventId: event.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const pendingParticipant = result.data.find(p => p.profile_id === pendingProfile.id)
      const reservationsParticipant = result.data.find(p => p.profile_id === reservationsProfile.id)
      expect(pendingParticipant).toBeDefined()
      expect(reservationsParticipant).toBeDefined()
    }
  })
})

describe("getRejectedEventParticipants - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()

    await kysely
      .deleteFrom("event_participants")
      .where("profile_id", "in", (eb) =>
        eb.selectFrom("profiles").select("id").where("email", "like", "test-get-rejected-%")
      )
      .execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should return only rejected applied participants for an event", async () => {
    const rejectedAppliedProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-get-rejected-applied@example.com",
      full_name: "Rejected Applied",
      social_name: "Rej Social",
      approved_to_attend: "rejected"
    })

    const approvedProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-get-rejected-approved@example.com",
      full_name: "Approved Profile",
      approved_to_attend: "approved"
    })

    const rejectedNotAppliedProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-get-rejected-not-applied@example.com",
      full_name: "Rejected Not Applied",
      approved_to_attend: "rejected"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Get Rejected Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: rejectedAppliedProfile.id,
      event_id: event.id,
      is_user_applied: true
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: approvedProfile.id,
      event_id: event.id,
      is_user_applied: true
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: rejectedNotAppliedProfile.id,
      event_id: event.id,
      is_user_applied: false
    })

    const result = await getRejectedEventParticipants(event.id)

    expect(result).toHaveLength(1)
    expect(result[0].profile_id).toBe(rejectedAppliedProfile.id)
    expect(result[0].full_name).toBe("Rejected Applied")
    expect(result[0].social_name).toBe("Rej Social")
  })

  it("should return empty array when no rejected participants exist", async () => {
    const approvedProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-get-rejected-none@example.com",
      full_name: "Approved Only",
      approved_to_attend: "approved"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test No Rejected Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: approvedProfile.id,
      event_id: event.id,
      is_user_applied: true
    })

    const result = await getRejectedEventParticipants(event.id)

    expect(result).toHaveLength(0)
  })

  it("should handle null social_name correctly", async () => {
    const rejectedProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-get-rejected-no-social@example.com",
      full_name: "No Social Name",
      social_name: null,
      approved_to_attend: "rejected"
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Rejected No Social",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: rejectedProfile.id,
      event_id: event.id,
      is_user_applied: true
    })

    const result = await getRejectedEventParticipants(event.id)

    expect(result).toHaveLength(1)
    expect(result[0].social_name).toBeNull()
    expect(result[0].full_name).toBe("No Social Name")
  })
})

describe("getEventsForDashboard - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should return all Event fields needed for EventCard display", async () => {
    const event = await createTestEvent(tracker, kysely, {
      title: "Full Event Data Test",
      emoji: "🎉",
      location: "Test Location",
      ticket_price: 10000,
      event_status: "Registration Open",
      event_type: "regular",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      time_event_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      time_application_start: new Date().toISOString(),
      time_group_start: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString(),
      time_group_end: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString(),
      time_payment_start: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      time_payment_end: new Date(Date.now() + 13 * 24 * 60 * 60 * 1000).toISOString(),
      total_spots: 50
    })

    const events = await getEventsForDashboard()

    expect(events).toBeDefined()
    expect(Array.isArray(events)).toBe(true)

    const createdEvent = events.find(e => e.id === event.id)
    expect(createdEvent).toBeDefined()

    // Verify all Event fields are present
    expect(createdEvent).toHaveProperty("id")
    expect(createdEvent).toHaveProperty("title")
    expect(createdEvent).toHaveProperty("emoji")
    expect(createdEvent).toHaveProperty("event_status")
    expect(createdEvent).toHaveProperty("location")
    expect(createdEvent).toHaveProperty("ticket_price")
    expect(createdEvent).toHaveProperty("time_event_start")
    expect(createdEvent).toHaveProperty("time_event_end")
    expect(createdEvent).toHaveProperty("time_application_start")
    expect(createdEvent).toHaveProperty("time_group_start")
    expect(createdEvent).toHaveProperty("time_group_end")
    expect(createdEvent).toHaveProperty("time_payment_start")
    expect(createdEvent).toHaveProperty("time_payment_end")
  })

  it("should order events by time_event_start descending", async () => {
    const olderEvent = await createTestEvent(tracker, kysely, {
      title: "Older Event",
      time_event_start: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
    })

    const newerEvent = await createTestEvent(tracker, kysely, {
      title: "Newer Event",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    })

    const events = await getEventsForDashboard()

    const olderIndex = events.findIndex(e => e.id === olderEvent.id)
    const newerIndex = events.findIndex(e => e.id === newerEvent.id)

    expect(newerIndex).toBeLessThan(olderIndex)
  })

  it("should return every event, without truncating the list", async () => {
    for (const index of [1, 2, 3]) {
      await createTestEvent(tracker, kysely, {
        title: `Unlimited Dashboard Event ${index}`,
        time_event_start: new Date(
          Date.now() + index * 24 * 60 * 60 * 1000,
        ).toISOString(),
      })
    }

    const [{ total }] = await kysely
      .selectFrom("events")
      .select((eb) => eb.fn.countAll<string>().as("total"))
      .execute()

    const events = await getEventsForDashboard()

    expect(events).toHaveLength(Number(total))
  })
})

describe("getAllProfiles - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()

    await kysely
      .deleteFrom("event_participants")
      .where("profile_id", "in", (eb) =>
        eb.selectFrom("profiles").select("id").where("email", "like", "test-global-%")
      )
      .execute()

    await kysely
      .deleteFrom("profiles")
      .where("email", "like", "test-global-%")
      .execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should return all profiles with computed fields", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-basic@example.com",
      full_name: "Test Global Basic",
      gender: ["man"],
      orientation: ["heterosexual"],
      where_lives: "São Paulo",
      flag: "none",
      approved_to_attend: "approved"
    })

    const result = await getAllProfiles()

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const foundProfile = result.data.find(p => p.id === profile.id)
      expect(foundProfile).toBeDefined()
      expect(foundProfile).toHaveProperty("id")
      expect(foundProfile).toHaveProperty("email", "test-global-basic@example.com")
      expect(foundProfile).toHaveProperty("full_name", "Test Global Basic")
      expect(foundProfile).toHaveProperty("attended_events_count")
      expect(foundProfile).toHaveProperty("last_attended_event_title")
      expect(foundProfile).toHaveProperty("last_attended_event_date")
      expect(foundProfile).toHaveProperty("last_attended_event_id")
    }
  })

  it("should exclude profiles where basic_data_filled is false", async () => {
    const filledProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-filled@example.com",
      full_name: "Test Filled Profile",
      basic_data_filled: true
    })

    const unfilledProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-unfilled@example.com",
      full_name: "Test Unfilled Profile",
      basic_data_filled: false
    })

    const result = await getAllProfiles()

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const foundFilled = result.data.find(p => p.id === filledProfile.id)
      const foundUnfilled = result.data.find(p => p.id === unfilledProfile.id)
      expect(foundFilled).toBeDefined()
      expect(foundUnfilled).toBeUndefined()
    }
  })

  it("should calculate attended_events_count correctly", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-count@example.com",
      full_name: "Test Global Count"
    })

    const completedEvent1 = await createTestEvent(tracker, kysely, {
      title: "Completed Event 1",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
    })

    const completedEvent2 = await createTestEvent(tracker, kysely, {
      title: "Completed Event 2",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvent1.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvent2.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    const result = await getAllProfiles()

    if (result.success) {
      const foundProfile = result.data.find(p => p.id === profile.id)
      expect(foundProfile?.attended_events_count).toBe(2)
    }
  })

  it("should return last_attended_event fields correctly", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-last-event@example.com",
      full_name: "Test Global Last Event"
    })

    const olderEvent = await createTestEvent(tracker, kysely, {
      title: "Older Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
    })

    const recentEvent = await createTestEvent(tracker, kysely, {
      title: "Most Recent Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: olderEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: recentEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    const result = await getAllProfiles()

    if (result.success) {
      const foundProfile = result.data.find(p => p.id === profile.id)
      expect(foundProfile?.last_attended_event_title).toBe("Most Recent Event")
      expect(foundProfile?.last_attended_event_id).toBe(recentEvent.id)
      expect(foundProfile?.last_attended_event_date).toBeDefined()
    }
  })

  it("should filter by gender (array contains)", async () => {
    const manProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-gender-man@example.com",
      full_name: "Test Gender Man",
      gender: ["man"]
    })

    const womanProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-gender-woman@example.com",
      full_name: "Test Gender Woman",
      gender: ["woman"]
    })

    const result = await getAllProfiles({ gender: ["man"] })

    if (result.success) {
      const foundMan = result.data.find(p => p.id === manProfile.id)
      const foundWoman = result.data.find(p => p.id === womanProfile.id)
      expect(foundMan).toBeDefined()
      expect(foundWoman).toBeUndefined()
    }
  })

  it("should filter by orientation (array contains)", async () => {
    const heteroProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-orientation-hetero@example.com",
      full_name: "Test Orientation Hetero",
      orientation: ["heterosexual"]
    })

    const biProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-orientation-bi@example.com",
      full_name: "Test Orientation Bi",
      orientation: ["bisexual"]
    })

    const result = await getAllProfiles({ orientation: ["bisexual"] })

    if (result.success) {
      const foundHetero = result.data.find(p => p.id === heteroProfile.id)
      const foundBi = result.data.find(p => p.id === biProfile.id)
      expect(foundHetero).toBeUndefined()
      expect(foundBi).toBeDefined()
    }
  })

  it("should filter by is_veteran", async () => {
    const veteranProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-veteran@example.com",
      full_name: "Test Veteran",
      is_veteran: true
    })

    const rookieProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-rookie@example.com",
      full_name: "Test Rookie",
      is_veteran: false
    })

    const result = await getAllProfiles({ is_veteran: true })

    if (result.success) {
      const foundVeteran = result.data.find(p => p.id === veteranProfile.id)
      const foundRookie = result.data.find(p => p.id === rookieProfile.id)
      expect(foundVeteran).toBeDefined()
      expect(foundRookie).toBeUndefined()
    }
  })

  it("should filter by flag", async () => {
    const yellowFlagProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-flag-yellow@example.com",
      full_name: "Test Yellow Flag",
      flag: "yellow",
      flag_notes: "Test notes"
    })

    const noFlagProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-flag-none@example.com",
      full_name: "Test No Flag",
      flag: "none"
    })

    const result = await getAllProfiles({ flag: ["yellow"] })

    if (result.success) {
      const foundYellow = result.data.find(p => p.id === yellowFlagProfile.id)
      const foundNone = result.data.find(p => p.id === noFlagProfile.id)
      expect(foundYellow).toBeDefined()
      expect(foundNone).toBeUndefined()
    }
  })

  it("should filter by where_lives (partial match)", async () => {
    const spProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-city-sp@example.com",
      full_name: "Test SP City",
      where_lives: "São Paulo"
    })

    const rjProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-city-rj@example.com",
      full_name: "Test RJ City",
      where_lives: "Rio de Janeiro"
    })

    const result = await getAllProfiles({ where_lives: "Paulo" })

    if (result.success) {
      const foundSP = result.data.find(p => p.id === spProfile.id)
      const foundRJ = result.data.find(p => p.id === rjProfile.id)
      expect(foundSP).toBeDefined()
      expect(foundRJ).toBeUndefined()
    }
  })

  it("should filter by approved_to_attend", async () => {
    const approvedProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-approved@example.com",
      full_name: "Test Approved",
      approved_to_attend: "approved"
    })

    const pendingProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-pending@example.com",
      full_name: "Test Pending",
      approved_to_attend: "pending"
    })

    const result = await getAllProfiles({ approved_to_attend: ["approved"] })

    if (result.success) {
      const foundApproved = result.data.find(p => p.id === approvedProfile.id)
      const foundPending = result.data.find(p => p.id === pendingProfile.id)
      expect(foundApproved).toBeDefined()
      expect(foundPending).toBeUndefined()
    }
  })

  it("should combine multiple filters", async () => {
    const matchingProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-multi-match@example.com",
      full_name: "Test Multi Match",
      gender: ["man"],
      is_veteran: true,
      flag: "none",
      approved_to_attend: "approved"
    })

    const nonMatchingProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-multi-nomatch@example.com",
      full_name: "Test Multi No Match",
      gender: ["woman"],
      is_veteran: true,
      flag: "none",
      approved_to_attend: "approved"
    })

    const result = await getAllProfiles({
      gender: ["man"],
      is_veteran: true,
      approved_to_attend: ["approved"]
    })

    if (result.success) {
      const foundMatch = result.data.find(p => p.id === matchingProfile.id)
      const foundNoMatch = result.data.find(p => p.id === nonMatchingProfile.id)
      expect(foundMatch).toBeDefined()
      expect(foundNoMatch).toBeUndefined()
    }
  })

  it("should return empty array when no matches", async () => {
    await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-nomatch@example.com",
      full_name: "Test No Match",
      gender: ["man"]
    })

    const result = await getAllProfiles({ gender: ["non-binary"] })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const testProfiles = result.data.filter(p => p.email?.startsWith("test-global-"))
      expect(testProfiles).toHaveLength(0)
    }
  })

  it("should exclude cancelled events from count", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-cancelled@example.com",
      full_name: "Test Cancelled Events"
    })

    const completedEvent = await createTestEvent(tracker, kysely, {
      title: "Completed Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
    })

    const cancelledEvent = await createTestEvent(tracker, kysely, {
      title: "Cancelled Event",
      event_status: "Cancelled",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: completedEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: cancelledEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    const result = await getAllProfiles()

    if (result.success) {
      const foundProfile = result.data.find(p => p.id === profile.id)
      expect(foundProfile?.attended_events_count).toBe(1)
    }
  })

  it("should only count attended and finalised events", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-status@example.com",
      full_name: "Test Status"
    })

    const attendedEvent = await createTestEvent(tracker, kysely, {
      title: "Attended Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
    })

    const notAttendedEvent = await createTestEvent(tracker, kysely, {
      title: "Not Attended Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    const pendingEvent = await createTestEvent(tracker, kysely, {
      title: "Pending Event",
      event_status: "Registration Open",
      time_event_start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: attendedEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: notAttendedEvent.id,
      application_status: "finalised",
      attendance_status: "not-attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: pendingEvent.id,
      application_status: "pending",
      attendance_status: "pending"
    })

    const result = await getAllProfiles()

    if (result.success) {
      const foundProfile = result.data.find(p => p.id === profile.id)
      expect(foundProfile?.attended_events_count).toBe(1)
    }
  })

  it("should return null for last event when no events exist", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-no-events@example.com",
      full_name: "Test No Events"
    })

    const result = await getAllProfiles()

    if (result.success) {
      const foundProfile = result.data.find(p => p.id === profile.id)
      expect(foundProfile?.attended_events_count).toBe(0)
      expect(foundProfile?.last_attended_event_title).toBeNull()
      expect(foundProfile?.last_attended_event_date).toBeNull()
      expect(foundProfile?.last_attended_event_id).toBeNull()
    }
  })

  it("should handle empty filter arrays without errors", async () => {
    await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-empty-filters@example.com",
      full_name: "Test Empty Filters"
    })

    const result = await getAllProfiles({
      gender: [],
      orientation: [],
      flag: [],
      approved_to_attend: []
    })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      expect(Array.isArray(result.data)).toBe(true)
    }
  })

  it("should support pagination with limit", async () => {
    for (let i = 0; i < 5; i++) {
      await createTestProfile(tracker, kysely, {
        user_id: null,
        email: `test-global-pagination-${i}@example.com`,
        full_name: `Test Pagination ${i}`
      })
    }

    const result = await getAllProfiles({ limit: 3 })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      expect(result.data.length).toBeLessThanOrEqual(3)
    }
  })

  it("should support pagination with offset", async () => {
    const profiles = []
    for (let i = 0; i < 3; i++) {
      const profile = await createTestProfile(tracker, kysely, {
        user_id: null,
        email: `test-global-offset-${i}@example.com`,
        full_name: `AAA Test Offset ${i}` // AAA prefix to ensure they come first in ordering
      })
      profiles.push(profile)
    }

    const firstPage = await getAllProfiles({ limit: 2, offset: 0 })
    const secondPage = await getAllProfiles({ limit: 2, offset: 2 })

    expect(firstPage).toHaveProperty("success", true)
    expect(secondPage).toHaveProperty("success", true)

    if (firstPage.success && secondPage.success) {
      // Ensure results are different (offset working)
      const firstPageIds = firstPage.data.map(p => p.id)
      const secondPageIds = secondPage.data.map(p => p.id)
      const overlap = firstPageIds.filter(id => secondPageIds.includes(id))
      expect(overlap).toHaveLength(0)
    }
  })

  it("should return results ordered by created_at DESC (newest first)", async () => {
    // Create older profile first
    const olderProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-order-older@example.com",
      full_name: "Older Profile"
    })

    // Small delay to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10))

    // Create newer profile second
    const newerProfile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-global-order-newer@example.com",
      full_name: "Newer Profile"
    })

    const result = await getAllProfiles()

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      const newerIndex = result.data.findIndex(p => p.id === newerProfile.id)
      const olderIndex = result.data.findIndex(p => p.id === olderProfile.id)
      // Newer profile should appear before older profile (DESC order)
      expect(newerIndex).toBeLessThan(olderIndex)
    }
  })
})

describe("getProfileById - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()

    await kysely
      .deleteFrom("event_participants")
      .where("profile_id", "in", (eb) =>
        eb.selectFrom("profiles").select("id").where("email", "like", "test-profile-by-id-%")
      )
      .execute()

    await kysely
      .deleteFrom("profiles")
      .where("email", "like", "test-profile-by-id-%")
      .execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should return a single profile with computed fields", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-profile-by-id-basic@example.com",
      full_name: "Test Profile By Id",
      gender: ["man"],
      orientation: ["heterosexual"],
      where_lives: "São Paulo",
      flag: "none",
      approved_to_attend: "approved"
    })

    const result = await getProfileById({ profileId: profile.id })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      expect(result.data).toBeDefined()
      expect(result.data.id).toBe(profile.id)
      expect(result.data.email).toBe("test-profile-by-id-basic@example.com")
      expect(result.data.full_name).toBe("Test Profile By Id")
      expect(result.data).toHaveProperty("attended_events_count")
      expect(result.data).toHaveProperty("last_attended_event_title")
      expect(result.data).toHaveProperty("last_attended_event_date")
      expect(result.data).toHaveProperty("last_attended_event_id")
    }
  })

  it("should return error when profile does not exist", async () => {
    const result = await getProfileById({ profileId: "non-existent-id" })

    expect(result).toHaveProperty("success", false)
  })

  it("should calculate attended_events_count correctly", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-profile-by-id-count@example.com",
      full_name: "Test Count"
    })

    const event1 = await createTestEvent(tracker, kysely, {
      title: "Event 1",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
    })

    const event2 = await createTestEvent(tracker, kysely, {
      title: "Event 2",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event1.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event2.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    const result = await getProfileById({ profileId: profile.id })

    if (result.success) {
      expect(result.data.attended_events_count).toBe(2)
    }
  })

  it("should return last_attended_event fields correctly", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-profile-by-id-last-event@example.com",
      full_name: "Test Last Event"
    })

    const olderEvent = await createTestEvent(tracker, kysely, {
      title: "Older Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
    })

    const recentEvent = await createTestEvent(tracker, kysely, {
      title: "Most Recent Event",
      event_status: "Completed",
      time_event_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: olderEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: recentEvent.id,
      application_status: "finalised",
      attendance_status: "attended"
    })

    const result = await getProfileById({ profileId: profile.id })

    if (result.success) {
      expect(result.data.last_attended_event_title).toBe("Most Recent Event")
      expect(result.data.last_attended_event_id).toBe(recentEvent.id)
      expect(result.data.last_attended_event_date).toBeDefined()
    }
  })

  it("should return null for last event when no events exist", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-profile-by-id-no-events@example.com",
      full_name: "Test No Events"
    })

    const result = await getProfileById({ profileId: profile.id })

    if (result.success) {
      expect(result.data.attended_events_count).toBe(0)
      expect(result.data.last_attended_event_title).toBeNull()
      expect(result.data.last_attended_event_date).toBeNull()
      expect(result.data.last_attended_event_id).toBeNull()
    }
  })
})

describe("updateProfileApprovalStatus - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()

    await kysely
      .deleteFrom("profiles")
      .where("email", "like", "test-approval-status-%")
      .execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should update approval status to approved", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-approval-status-approved@example.com",
      full_name: "Test Approval Approved",
      approved_to_attend: "pending"
    })

    const result = await updateProfileApprovalStatus({
      intent: "update-profile-approval-status",
      profile_id: profile.id,
      approved_to_attend: "approved"
    })

    expect(result).toHaveProperty("success", true)
    if (result.success) {
      expect(result.data.profile_id).toBe(profile.id)
      expect(result.data.approved_to_attend).toBe("approved")
    }

    // Verify in database
    const updatedProfile = await kysely
      .selectFrom("profiles")
      .selectAll()
      .where("id", "=", profile.id)
      .executeTakeFirst()

    expect(updatedProfile?.approved_to_attend).toBe("approved")
  })

  it("should update approval status to approved_with_reservations", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-approval-status-reservations@example.com",
      general_notes: "Motivo",
      full_name: "Test Approval Reservations",
      approved_to_attend: "pending"
    })

    const result = await updateProfileApprovalStatus({
      intent: "update-profile-approval-status",
      profile_id: profile.id,
      approved_to_attend: "approved_with_reservations"
    })

    expect(result).toHaveProperty("success", true)

    const updatedProfile = await kysely
      .selectFrom("profiles")
      .selectAll()
      .where("id", "=", profile.id)
      .executeTakeFirst()

    expect(updatedProfile?.approved_to_attend).toBe("approved_with_reservations")
  })

  it("should update approval status to rejected", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-approval-status-rejected@example.com",
      general_notes: "Motivo",
      full_name: "Test Approval Rejected",
      approved_to_attend: "approved"
    })

    const result = await updateProfileApprovalStatus({
      intent: "update-profile-approval-status",
      profile_id: profile.id,
      approved_to_attend: "rejected"
    })

    expect(result).toHaveProperty("success", true)

    const updatedProfile = await kysely
      .selectFrom("profiles")
      .selectAll()
      .where("id", "=", profile.id)
      .executeTakeFirst()

    expect(updatedProfile?.approved_to_attend).toBe("rejected")
  })

  it("should update approval status to pending", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-approval-status-pending@example.com",
      full_name: "Test Approval Pending",
      approved_to_attend: "approved"
    })

    const result = await updateProfileApprovalStatus({
      intent: "update-profile-approval-status",
      profile_id: profile.id,
      approved_to_attend: "pending"
    })

    expect(result).toHaveProperty("success", true)

    const updatedProfile = await kysely
      .selectFrom("profiles")
      .selectAll()
      .where("id", "=", profile.id)
      .executeTakeFirst()

    expect(updatedProfile?.approved_to_attend).toBe("pending")
  })

  it("should fail when profile_id does not exist", async () => {
    const result = await updateProfileApprovalStatus({
      intent: "update-profile-approval-status",
      profile_id: "00000000-0000-0000-0000-000000000000",
      approved_to_attend: "approved"
    })

    expect(result).toHaveProperty("success", false)
  })

  it("should fail with invalid profile_id format", async () => {
    const result = await updateProfileApprovalStatus({
      intent: "update-profile-approval-status",
      profile_id: "invalid-uuid",
      approved_to_attend: "approved"
    })

    expect(result).toHaveProperty("success", false)
  })
})

describe("updateEventParticipantById - approved_to_attend update via inline table edit", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()
    await kysely
      .deleteFrom("event_participants")
      .where("profile_id", "in", (eb) =>
        eb.selectFrom("profiles").select("id").where("email", "like", "test-approved-to-attend-%")
      )
      .execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  it("should update profiles.approved_to_attend when set to 'approved' via updateEventParticipantById", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-approved-to-attend-approved@example.com",
      full_name: "Test Approved Status",
      approved_to_attend: "pending",
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Approval Event",
      time_event_start: new Date().toISOString(),
    })

    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true,
    })

    const result = await updateEventParticipantById({
      id: participant.id,
      profile_id: profile.id,
      intent: "update-event-participant",
      approved_to_attend: "approved",
    })

    expect(result.success).toBe(true)

    const updatedProfile = await kysely
      .selectFrom("profiles")
      .selectAll()
      .where("id", "=", profile.id)
      .executeTakeFirst()

    expect(updatedProfile?.approved_to_attend).toBe("approved")
  })

  it("should update profiles.approved_to_attend when set to 'rejected' via updateEventParticipantById", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-approved-to-attend-rejected@example.com",
      general_notes: "Motivo",
      full_name: "Test Rejected Status",
      approved_to_attend: "pending",
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Rejection Event",
      time_event_start: new Date().toISOString(),
    })

    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true,
    })

    const result = await updateEventParticipantById({
      id: participant.id,
      profile_id: profile.id,
      intent: "update-event-participant",
      approved_to_attend: "rejected",
    })

    expect(result.success).toBe(true)

    const updatedProfile = await kysely
      .selectFrom("profiles")
      .selectAll()
      .where("id", "=", profile.id)
      .executeTakeFirst()

    expect(updatedProfile?.approved_to_attend).toBe("rejected")
  })

  it("should not touch profiles.approved_to_attend when only attendance_status is updated (regression guard)", async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-approved-to-attend-regression@example.com",
      full_name: "Test Regression Guard",
      approved_to_attend: "pending",
    })

    const event = await createTestEvent(tracker, kysely, {
      title: "Test Regression Event",
      time_event_start: new Date().toISOString(),
    })

    const participant = await createTestEventParticipant(tracker, kysely, {
      profile_id: profile.id,
      event_id: event.id,
      is_user_applied: true,
      attendance_status: "pending",
    })

    const result = await updateEventParticipantById({
      id: participant.id,
      profile_id: profile.id,
      intent: "update-event-participant",
      attendance_status: "attended",
    })

    expect(result.success).toBe(true)

    const updatedProfile = await kysely
      .selectFrom("profiles")
      .selectAll()
      .where("id", "=", profile.id)
      .executeTakeFirst()

    expect(updatedProfile?.approved_to_attend).toBe("pending")
  })
})

describe("findProfileIdForAdminLookup - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(() => {
    tracker.clear()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  const createProfileWithoutBasicData = () =>
    createTestProfile(tracker, kysely, {
      user_id: null,
      email: "test-lookup-unfilled@example.com",
      basic_data_filled: false,
    })

  it("should find a profile without basic data by its ID", async () => {
    const profile = await createProfileWithoutBasicData()

    const result = await findProfileIdForAdminLookup({ query: ` ${profile.id} ` })

    expect(result).toEqual({ success: true, data: profile.id, errors: [] })
  })

  it("should find a profile without basic data by its e-mail, in any case", async () => {
    const profile = await createProfileWithoutBasicData()

    const result = await findProfileIdForAdminLookup({
      query: "Test-Lookup-Unfilled@Example.com",
    })

    expect(result).toEqual({ success: true, data: profile.id, errors: [] })
  })

  it("should find nothing for text that matches no profile", async () => {
    await createProfileWithoutBasicData()

    const byText = await findProfileIdForAdminLookup({ query: "not-an-id" })
    const byUnknownId = await findProfileIdForAdminLookup({
      query: "00000000-0000-4000-8000-000000000000",
    })

    expect(byText).toEqual({ success: true, data: null, errors: [] })
    expect(byUnknownId).toEqual({ success: true, data: null, errors: [] })
  })
})

describe("general note required by the evaluation - Integration Tests", () => {
  const { tracker, kysely } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()
    await kysely
      .deleteFrom("profiles")
      .where("email", "like", "test-note-required-%")
      .execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  const aProfile = (
    label: string,
    data: { approved_to_attend?: ProfileApprovedToAttendStatus; general_notes?: string | null } = {},
  ) =>
    createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test-note-required-${label}@example.com`,
      full_name: `Test Note Required ${label}`,
      ...data,
    })

  const statusOf = async (profileId: string) =>
    (
      await kysely
        .selectFrom("profiles")
        .select("approved_to_attend")
        .where("id", "=", profileId)
        .executeTakeFirstOrThrow()
    ).approved_to_attend

  describe.each(["rejected", "approved_with_reservations"] as const)(
    "evaluating as %s",
    (status) => {
      it("is refused through the approval dropdown without a general note", async () => {
        const profile = await aProfile(`dropdown-${status}`)

        const result = await updateProfileApprovalStatus({
          intent: "update-profile-approval-status",
          profile_id: profile.id,
          approved_to_attend: status,
        })

        expect(result.success).toBe(false)
        expect(await statusOf(profile.id)).toBe("pending")
      })

      it("is accepted through the approval dropdown when the profile has a note", async () => {
        const profile = await aProfile(`dropdown-note-${status}`, {
          general_notes: "Motivo",
        })

        const result = await updateProfileApprovalStatus({
          intent: "update-profile-approval-status",
          profile_id: profile.id,
          approved_to_attend: status,
        })

        expect(result.success).toBe(true)
        expect(await statusOf(profile.id)).toBe(status)
      })

      it("is refused through the table edit without a general note", async () => {
        const profile = await aProfile(`notes-${status}`)

        const result = await updateProfileAdminNotes({
          intent: "update-profile-admin-notes",
          profile_id: profile.id,
          approved_to_attend: status,
        })

        expect(result.success).toBe(false)
        expect(await statusOf(profile.id)).toBe("pending")
      })

      it("is accepted through the table edit when the same save brings the note", async () => {
        const profile = await aProfile(`notes-with-${status}`)

        const result = await updateProfileAdminNotes({
          intent: "update-profile-admin-notes",
          profile_id: profile.id,
          approved_to_attend: status,
          general_notes: "Motivo",
        })

        expect(result.success).toBe(true)
        expect(await statusOf(profile.id)).toBe(status)
      })

      it("is refused through the participant row without a general note", async () => {
        const profile = await aProfile(`row-${status}`)
        const event = await createTestEvent(tracker, kysely, {
          title: "Evento nota obrigatória",
          time_event_start: new Date().toISOString(),
        })
        const participant = await createTestEventParticipant(tracker, kysely, {
          profile_id: profile.id,
          event_id: event.id,
          is_user_applied: true,
        })

        const result = await updateEventParticipantById({
          id: participant.id,
          profile_id: profile.id,
          intent: "update-event-participant",
          approved_to_attend: status,
        })

        expect(result.success).toBe(false)
        expect(await statusOf(profile.id)).toBe("pending")
      })

      it("does not let the note be emptied", async () => {
        const profile = await aProfile(`empty-${status}`, {
          approved_to_attend: status,
          general_notes: "Motivo",
        })

        const result = await updateProfileAdminNotes({
          intent: "update-profile-admin-notes",
          profile_id: profile.id,
          general_notes: "",
        })

        expect(result.success).toBe(false)
      })
    },
  )

  it("keeps the note optional for the other evaluations", async () => {
    const profile = await aProfile("optional")

    const result = await updateProfileApprovalStatus({
      intent: "update-profile-approval-status",
      profile_id: profile.id,
      approved_to_attend: "approved",
    })

    expect(result.success).toBe(true)
    expect(await statusOf(profile.id)).toBe("approved")
  })

  it("leaves someone already rejected without a note alone when another field changes", async () => {
    const profile = await aProfile("legacy", { approved_to_attend: "rejected" })

    const result = await updateProfileAdminNotes({
      intent: "update-profile-admin-notes",
      profile_id: profile.id,
      is_veteran: true,
    })

    expect(result.success).toBe(true)
    expect(await statusOf(profile.id)).toBe("rejected")
  })
})
