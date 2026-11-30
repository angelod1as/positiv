import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest"
import {
  LISTMONK_REGISTERED_LIST_ID,
  LISTMONK_VETERANS_LIST_ID,
} from "~/lib/constants/constants"

const { mockExecute, mockSet, refreshNewsletterSubscriber } = vi.hoisted(
  () => ({
    mockExecute: vi.fn(),
    mockSet: vi.fn(),
    refreshNewsletterSubscriber: vi.fn(),
  }),
)

vi.mock("~/lib/supabase/db.server", () => {
  const chain = {
    selectFrom: vi.fn().mockReturnThis(),
    innerJoin: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    updateTable: vi.fn().mockReturnThis(),
    set: vi.fn((values: unknown) => {
      mockSet(values)
      return chain
    }),
    where: vi.fn().mockReturnThis(),
    execute: mockExecute,
  }
  return { db: chain }
})

vi.mock("varlock/env", () => ({
  ENV: {
    LISTMONK_API_URL: "https://listmonk.test",
    LISTMONK_API_USERNAME: "testuser",
    LISTMONK_API_PASSWORD: "testpass",
  },
}))

vi.mock("./auto-subscribe.server", () => ({ refreshNewsletterSubscriber }))

vi.mock("~/lib/logger/logger.server", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}))

import { reconcileRegisteredList } from "./registered-list-reconcile.server"

type MembershipStatus = "confirmed" | "unconfirmed" | "unsubscribed"

interface FakeSubscriber {
  id: number
  email: string
  status: "enabled" | "blocklisted"
  lists: Map<number, MembershipStatus>
}

interface ConsentedRow {
  profile_id: string
  listmonk_subscriber_id: number | null
  email: string
}

const jsonResponse = (body: unknown) =>
  ({ ok: true, json: async () => body }) as Response

function createFakeListmonk(subscribers: FakeSubscriber[]) {
  return async (input: string | URL | Request, init?: RequestInit) => {
    const url = decodeURIComponent(String(input))
    const method = init?.method ?? "GET"

    if (method === "GET" && url.includes("/api/subscribers?query=")) {
      const page = Number(url.match(/[?&]page=(\d+)/)?.[1] ?? 1)
      const results =
        page > 1
          ? []
          : subscribers.map(({ id, email, status, lists }) => ({
              id,
              email,
              name: email,
              status,
              updated_at: "2026-01-01T00:00:00Z",
              lists: [...lists].map(([listId, subscriptionStatus]) => ({
                id: listId,
                subscription_status: subscriptionStatus,
                subscription_updated_at: "2026-01-01T00:00:00Z",
              })),
            }))
      return jsonResponse({
        data: { results, total: results.length, page, per_page: 100 },
      })
    }

    if (method === "PUT" && url.endsWith("/api/subscribers/lists")) {
      const body = JSON.parse(String(init?.body)) as {
        ids: number[]
        action: "add" | "remove" | "unsubscribe"
        target_list_ids: number[]
      }
      for (const subscriber of subscribers) {
        if (!body.ids.includes(subscriber.id)) continue
        for (const listId of body.target_list_ids) {
          if (body.action === "add") subscriber.lists.set(listId, "confirmed")
          else if (body.action === "remove") subscriber.lists.delete(listId)
          else subscriber.lists.set(listId, "unsubscribed")
        }
      }
      return jsonResponse({ data: true })
    }

    throw new Error(`Unexpected Listmonk call: ${method} ${url}`)
  }
}

const subscriber = (
  id: number,
  email: string,
  lists: Array<[number, MembershipStatus]>,
  status: FakeSubscriber["status"] = "enabled",
): FakeSubscriber => ({ id, email, status, lists: new Map(lists) })

const consented = (
  profileId: string,
  subscriberId: number | null,
  email: string,
): ConsentedRow => ({
  profile_id: profileId,
  listmonk_subscriber_id: subscriberId,
  email,
})

describe("reconcileRegisteredList", () => {
  let fetchSpy: MockInstance

  const given = (rows: ConsentedRow[], subscribers: FakeSubscriber[]) => {
    mockExecute.mockResolvedValueOnce(rows).mockResolvedValue([])
    fetchSpy.mockImplementation(createFakeListmonk(subscribers))
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockExecute.mockReset()
    fetchSpy = vi.spyOn(globalThis, "fetch")
    refreshNewsletterSubscriber.mockResolvedValue({
      success: true,
      data: undefined,
      errors: [],
    })
  })

  afterEach(() => {
    fetchSpy.mockRestore()
  })

  it("puts back on Registered a consented subscriber whose membership vanished", async () => {
    const vanished = subscriber(10, "ana@positiv.test", [
      [LISTMONK_VETERANS_LIST_ID, "confirmed"],
    ])
    given([consented("p1", 10, "ana@positiv.test")], [vanished])

    const result = await reconcileRegisteredList()

    expect(result.success).toBe(true)
    expect(vanished.lists.get(LISTMONK_REGISTERED_LIST_ID)).toBe("confirmed")
    expect(result.success && result.data.resubscribed).toBe(1)
  })

  it("leaves alone someone already on Registered", async () => {
    const onList = subscriber(11, "bia@positiv.test", [
      [LISTMONK_REGISTERED_LIST_ID, "confirmed"],
    ])
    given([consented("p2", 11, "bia@positiv.test")], [onList])

    const result = await reconcileRegisteredList()

    expect(result.success && result.data.resubscribed).toBe(0)
    expect(
      fetchSpy.mock.calls.filter(([, init]) => init?.method === "PUT"),
    ).toHaveLength(0)
  })

  it("never resubscribes someone who unsubscribed from Registered", async () => {
    const leftRegistered = subscriber(12, "caio@positiv.test", [
      [LISTMONK_REGISTERED_LIST_ID, "unsubscribed"],
    ])
    given([consented("p3", 12, "caio@positiv.test")], [leftRegistered])

    const result = await reconcileRegisteredList()

    expect(leftRegistered.lists.get(LISTMONK_REGISTERED_LIST_ID)).toBe(
      "unsubscribed",
    )
    expect(result.success && result.data.resubscribed).toBe(0)
  })

  it("never resubscribes a blocklisted subscriber", async () => {
    const blocked = subscriber(
      13,
      "dani@positiv.test",
      [],
      "blocklisted",
    )
    given([consented("p4", 13, "dani@positiv.test")], [blocked])

    const result = await reconcileRegisteredList()

    expect(blocked.lists.has(LISTMONK_REGISTERED_LIST_ID)).toBe(false)
    expect(result.success && result.data.resubscribed).toBe(0)
    expect(refreshNewsletterSubscriber).not.toHaveBeenCalled()
  })

  it("updates the subscriber's email by ID when the profile email changed", async () => {
    const stale = subscriber(14, "old@positiv.test", [
      [LISTMONK_REGISTERED_LIST_ID, "confirmed"],
    ])
    given([consented("p5", 14, "new@positiv.test")], [stale])

    const result = await reconcileRegisteredList()

    expect(refreshNewsletterSubscriber).toHaveBeenCalledWith("p5")
    expect(result.success && result.data.emailsUpdated).toBe(1)
  })

  it("does not treat a difference in case or spacing as an email change", async () => {
    const same = subscriber(15, "Eva@Positiv.test", [
      [LISTMONK_REGISTERED_LIST_ID, "confirmed"],
    ])
    given([consented("p6", 15, " eva@positiv.test")], [same])

    await reconcileRegisteredList()

    expect(refreshNewsletterSubscriber).not.toHaveBeenCalled()
  })

  it("follows the subscriber found by email when the stored ID is gone", async () => {
    const byEmail = subscriber(16, "fabi@positiv.test", [])
    given([consented("p7", 99, "fabi@positiv.test")], [byEmail])

    const result = await reconcileRegisteredList()

    expect(mockSet).toHaveBeenCalledWith({ listmonk_subscriber_id: 16 })
    expect(byEmail.lists.get(LISTMONK_REGISTERED_LIST_ID)).toBe("confirmed")
    expect(result.success && result.data.resubscribed).toBe(1)
  })

  it("hands a subscriber missing from Listmonk to the retry job", async () => {
    const someoneElse = subscriber(30, "other@positiv.test", [
      [LISTMONK_REGISTERED_LIST_ID, "confirmed"],
    ])
    given([consented("p8", 17, "gil@positiv.test")], [someoneElse])

    const result = await reconcileRegisteredList()

    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ sync_status: "failed", retry_count: 0 }),
    )
    expect(result.success && result.data.missing).toBe(1)
  })

  it("keeps going when one person fails and counts the failure", async () => {
    const stale = subscriber(18, "old-h@positiv.test", [
      [LISTMONK_REGISTERED_LIST_ID, "confirmed"],
    ])
    const vanished = subscriber(19, "ivo@positiv.test", [])
    refreshNewsletterSubscriber.mockResolvedValueOnce({
      success: false,
      errors: [new Error("email already taken")],
    })
    given(
      [
        consented("p9", 18, "new-h@positiv.test"),
        consented("p10", 19, "ivo@positiv.test"),
      ],
      [stale, vanished],
    )

    const result = await reconcileRegisteredList()

    expect(result.success && result.data.failed).toBe(1)
    expect(vanished.lists.get(LISTMONK_REGISTERED_LIST_ID)).toBe("confirmed")
  })

  it("counts an email update even when putting the subscriber back then fails", async () => {
    const staleAndVanished = subscriber(21, "old-k@positiv.test", [])
    given([consented("p12", 21, "new-k@positiv.test")], [staleAndVanished])
    fetchSpy.mockImplementation(async (input, init) =>
      init?.method === "PUT"
        ? ({ ok: false, status: 500, statusText: "boom", text: async () => "" } as Response)
        : createFakeListmonk([staleAndVanished])(input as string, init),
    )

    const result = await reconcileRegisteredList()

    expect(result.success && result.data.emailsUpdated).toBe(1)
    expect(result.success && result.data.failed).toBe(1)
  })

  it("refuses to act when Listmonk returns no subscribers at all", async () => {
    given([consented("p11", 20, "jo@positiv.test")], [])

    const result = await reconcileRegisteredList()

    expect(result.success).toBe(false)
    expect(mockSet).not.toHaveBeenCalled()
  })
})
