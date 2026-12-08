import { describe, expect, it, vi } from "vitest"

vi.mock("~/business/profile/profiles.server", () => ({
  countPendingProfiles: vi.fn().mockResolvedValue(7),
}))

vi.mock("~/business/event/event.server", () => ({
  getEventsInProgress: vi.fn().mockResolvedValue([
    {
      id: "event-1",
      title: "Test Event 1",
      emoji: "🎉",
      event_status: "Registration Open",
      time_event_start: "2024-03-01T10:00:00",
      applications: 40,
      accepted: 25,
      paid: 18,
    },
  ]),
}))

vi.mock("~/business/settings/app-settings.server", () => ({
  isCardPaymentsEnabled: vi.fn().mockResolvedValue(false),
}))

vi.mock("~/business/feedback/feedback.server", () => ({
  getRecentFeedbacks: vi.fn().mockResolvedValue({
    success: true,
    data: [
      {
        id: "feedback-1",
        name: "Test User",
        email: "test@example.com",
        whatsapp: null,
        has_participated: "once",
        feedback_text: "Great event!",
        ip_address: "127.0.0.1",
        created_at: "2025-01-15T10:00:00Z",
        status: "new",
      },
    ],
  }),
}))

vi.mock("~/business/profile/likert-submissions.server", () => ({
  countLikertRespondents: vi.fn().mockResolvedValue({
    everyone: { answered: 6, total: 1186 },
    veterans: { answered: 6, total: 457 },
  }),
}))

// Import after mocking
import { getRecentFeedbacks } from "~/business/feedback/feedback.server"
import { isCardPaymentsEnabled } from "~/business/settings/app-settings.server"
import { loader } from "./dashboard-page"

describe("Dashboard Page Loader", () => {
  it("passes the card-payments flag through to the page", async () => {
    vi.mocked(isCardPaymentsEnabled).mockResolvedValueOnce(true)

    const result = await loader()

    expect(result.cardPaymentsEnabled).toBe(true)
  })

  it("loads how many have answered the Likert scale", async () => {
    const result = await loader()

    expect(result.likertRespondents).toEqual({
      everyone: { answered: 6, total: 1186 },
      veterans: { answered: 6, total: 457 },
    })
  })

  it("loads the events in progress with their numbers", async () => {
    const result = await loader()

    expect(result.eventsInProgress).toEqual([
      expect.objectContaining({
        id: "event-1",
        applications: 40,
        accepted: 25,
        paid: 18,
      }),
    ])
  })

  it("loads how many profiles wait for approval", async () => {
    const result = await loader()

    expect(result.pendingProfiles).toBe(7)
  })

  it("loads the recent feedbacks", async () => {
    const result = await loader()

    expect(result.recentFeedbacks).toEqual([
      expect.objectContaining({ id: "feedback-1", status: "new" }),
    ])
  })

  it("shows no feedbacks when they fail to load", async () => {
    vi.mocked(getRecentFeedbacks).mockResolvedValueOnce({
      success: false,
      errors: [new Error("boom")],
    })

    const result = await loader()

    expect(result.recentFeedbacks).toEqual([])
  })
})
