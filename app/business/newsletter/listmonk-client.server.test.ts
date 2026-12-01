import { describe, expect, it, vi, beforeEach, afterEach, type MockInstance } from "vitest"
import { logger } from "~/lib/logger/logger.server"
import {
  testConnection,
  addSubscriber,
  updateSubscriberById,
  addSubscribersToListBulk,
  removeSubscribersFromListBulk,
  removeSubscriber,
  unsubscribeSubscriber,
  createCampaign,
  updateCampaignStatus,
  setSubscriberAttribs,
  getSubscriberById,
  getSubscriberBounceCount,
  enableSubscriber,
  setListMembership,
} from "./listmonk-client.server"

vi.mock("varlock/env", () => ({
  ENV: {
    LISTMONK_API_URL: "https://listmonk.test",
    LISTMONK_API_USERNAME: "testuser",
    LISTMONK_API_PASSWORD: "testpass",
  },
}))

vi.mock("~/lib/logger/logger.server", () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}))

describe("testConnection", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("should make a request with correct BasicAuth header", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    } as Response)

    const result = await testConnection()

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://listmonk.test/api/subscribers",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Basic dGVzdHVzZXI6dGVzdHBhc3M=", // base64 of "testuser:testpass"
        }),
      })
    )
  })

  it("should fail when credentials are missing", async () => {
    const { ENV } = await import("varlock/env")
    const configured = { ...ENV }
    Object.assign(ENV, {
      LISTMONK_API_URL: undefined,
      LISTMONK_API_USERNAME: undefined,
      LISTMONK_API_PASSWORD: undefined,
    })

    let result
    try {
      result = await testConnection()
    } finally {
      Object.assign(ENV, configured)
    }

    expect(result.success).toBe(false)
  })
})

describe("addSubscriber", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("should add a subscriber with correct data and return subscriber ID", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { results: [] } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { id: 123 } }),
      } as Response)

    const result = await addSubscriber({
      email: "test@example.com",
      name: "Test User",
      lists: [1, 2],
      attributes: {
        profile_id: "abc-123",
        custom_field: "value",
      },
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual({ subscriberId: 123 })
    }
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://listmonk.test/api/subscribers",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Basic dGVzdHVzZXI6dGVzdHBhc3M=",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          email: "test@example.com",
          name: "Test User",
          lists: [1, 2],
          attribs: {
            profile_id: "abc-123",
            custom_field: "value",
          },
        }),
      })
    )
  })

  it("should fail when API returns error for new subscriber", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { results: [] } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
      } as Response)

    const result = await addSubscriber({
      email: "test@example.com",
      name: "Test User",
      lists: [1],
      attributes: {},
    })

    expect(result.success).toBe(false)
    expect(result.errors).toBeDefined()
  })

  it("should fail when network error occurs", async () => {
    fetchSpy.mockRejectedValue(new Error("Network error"))

    const result = await addSubscriber({
      email: "test@example.com",
      name: "Test User",
      lists: [1],
      attributes: {},
    })

    expect(result.success).toBe(false)
  })

  it("should return existing subscriber ID when subscriber already exists", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { results: [{ id: 456, email: "existing@example.com", lists: [{ id: 1 }], attribs: {} }] } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { id: 456 } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      } as Response)

    const result = await addSubscriber({
      email: "existing@example.com",
      name: "Existing User",
      lists: [4],
      attributes: { profile_id: "def-456" },
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual({ subscriberId: 456 })
    }
    const expectedEncodedQuery = encodeURIComponent("subscribers.email ILIKE 'existing@example.com' ESCAPE '\\'")
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      `https://listmonk.test/api/subscribers?query=${expectedEncodedQuery}`,
      expect.objectContaining({
        method: "GET",
      })
    )
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      "https://listmonk.test/api/subscribers/456",
      expect.objectContaining({
        method: "PUT",
        body: expect.stringContaining('"profile_id":"def-456"'),
      })
    )
    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      "https://listmonk.test/api/subscribers/lists",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          ids: [456],
          action: "add",
          target_list_ids: [4],
          status: "confirmed",
        }),
      })
    )
    expect(fetchSpy).toHaveBeenCalledTimes(3)
  })

  it("should create new subscriber and return ID when email does not exist", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { results: [] } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { id: 789 } }),
      } as Response)

    const result = await addSubscriber({
      email: "new@example.com",
      name: "New User",
      lists: [4],
      attributes: { profile_id: "ghi-789" },
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual({ subscriberId: 789 })
    }
    const expectedEncodedQuery = encodeURIComponent("subscribers.email ILIKE 'new@example.com' ESCAPE '\\'")
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      `https://listmonk.test/api/subscribers?query=${expectedEncodedQuery}`,
      expect.objectContaining({
        method: "GET",
      })
    )
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      "https://listmonk.test/api/subscribers",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "new@example.com",
          name: "New User",
          lists: [4],
          attribs: { profile_id: "ghi-789" },
        }),
      })
    )
  })

  it("should confirm only the requested lists, leaving lists the subscriber left untouched", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            results: [
              { id: 456, email: "existing@example.com", lists: [{ id: 1 }, { id: 2 }], attribs: {} },
            ],
          },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { id: 456 } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      } as Response)

    const result = await addSubscriber({
      email: "existing@example.com",
      name: "Existing User",
      lists: [4],
      attributes: { profile_id: "def-456" },
    })

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(3)

    const listCall = fetchSpy.mock.calls.find(
      (call) => call[0] === "https://listmonk.test/api/subscribers/lists"
    )
    expect(listCall).toBeDefined()
    const listBody = JSON.parse(listCall?.[1]?.body as string)
    expect(listBody).toEqual({
      ids: [456],
      action: "add",
      target_list_ids: [4],
      status: "confirmed",
    })
  })

  it("should escape single quotes in email addresses for API query", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ data: { results: [] } }),
    } as Response)

    await addSubscriber({
      email: "o'connor@example.com",
      name: "Test User",
      lists: [1],
      attributes: {},
    })

    const expectedEncodedQuery = encodeURIComponent("subscribers.email ILIKE 'o''connor@example.com' ESCAPE '\\'")
    expect(fetchSpy).toHaveBeenCalledWith(
      `https://listmonk.test/api/subscribers?query=${expectedEncodedQuery}`,
      expect.objectContaining({
        method: "GET",
      })
    )
  })

  it("should URL-encode the query parameter", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ data: { results: [] } }),
    } as Response)

    await addSubscriber({
      email: "test@example.com",
      name: "Test User",
      lists: [1],
      attributes: {},
    })

    // The query parameter should be URL-encoded
    const expectedEncodedQuery = encodeURIComponent("subscribers.email ILIKE 'test@example.com' ESCAPE '\\'")
    expect(fetchSpy).toHaveBeenCalledWith(
      `https://listmonk.test/api/subscribers?query=${expectedEncodedQuery}`,
      expect.objectContaining({
        method: "GET",
      })
    )
  })

  it("should throw error when subscriber lookup fails", async () => {
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
      text: async () => "Database error",
    } as Response)

    const result = await addSubscriber({
      email: "test@example.com",
      name: "Test User",
      lists: [1],
      attributes: {},
    })

    expect(result.success).toBe(false)
    expect(result.errors?.[0]?.message).toContain("Failed to query subscriber")
  })

  it("should merge existing attributes when updating subscriber", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            results: [
              {
                id: 456,
                email: "existing@example.com",
                lists: [{ id: 1 }],
                attribs: {
                  existing_field: "old_value",
                  another_field: "keep_this",
                },
              },
            ],
          },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { id: 456 } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      } as Response)

    const result = await addSubscriber({
      email: "existing@example.com",
      name: "Updated User",
      lists: [1],
      attributes: {
        existing_field: "new_value",
        new_field: "added",
      },
    })

    expect(result.success).toBe(true)
    const updateCall = fetchSpy.mock.calls.find(
      (call) => call[0] === "https://listmonk.test/api/subscribers/456"
    )
    expect(updateCall).toBeDefined()
    const updateBody = JSON.parse(updateCall?.[1]?.body as string)
    expect(updateBody.attribs).toEqual({
      existing_field: "new_value",
      another_field: "keep_this",
      new_field: "added",
    })
  })

  it("should leave every subscription alone when asked for no lists", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            results: [
              { id: 456, email: "existing@example.com", lists: [{ id: 4 }], attribs: {} },
            ],
          },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { id: 456 } }),
      } as Response)

    const result = await addSubscriber({
      email: "existing@example.com",
      name: "Existing User",
      lists: [],
      attributes: {},
    })

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(
      fetchSpy.mock.calls.some(
        (call) => call[0] === "https://listmonk.test/api/subscribers/lists"
      )
    ).toBe(false)
  })

  // Listmonk's PUT /api/subscribers/:id deletes every subscription not in
  // `lists`; sending the current ones without preconfirm keeps their statuses
  it("should keep every existing subscription when updating subscriber details", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            results: [
              {
                id: 456,
                email: "existing@example.com",
                lists: [{ id: 4 }, { id: 99 }],
                attribs: {},
              },
            ],
          },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { id: 456 } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      } as Response)

    await addSubscriber({
      email: "existing@example.com",
      name: "Existing User",
      lists: [4],
      attributes: {},
    })

    const updateCall = fetchSpy.mock.calls.find(
      (call) => call[0] === "https://listmonk.test/api/subscribers/456"
    )
    const updateBody = JSON.parse(updateCall?.[1]?.body as string)
    expect(updateBody.lists).toEqual([4, 99])
    expect(updateBody.preconfirm_subscriptions).toBeUndefined()
  })

  it("should use dedicated list management endpoint for additive list subscriptions", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            results: [
              {
                id: 789,
                email: "user@example.com",
                lists: [{ id: 1 }, { id: 2 }],
                attribs: { profile_id: "abc-123" },
              },
            ],
          },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { id: 789 } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      } as Response)

    const result = await addSubscriber({
      email: "user@example.com",
      name: "Test User",
      lists: [4],
      attributes: { profile_id: "abc-123" },
    })

    expect(result.success).toBe(true)

    expect(fetchSpy).toHaveBeenCalledWith(
      "https://listmonk.test/api/subscribers/lists",
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({
          Authorization: "Basic dGVzdHVzZXI6dGVzdHBhc3M=",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          ids: [789],
          action: "add",
          target_list_ids: [4],
          status: "confirmed",
        }),
      })
    )
  })
})

describe("updateSubscriberById", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("should move the subscriber to the new email, keeping its subscriptions and attributes", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            id: 456,
            email: "old@example.com",
            name: "Old Name",
            lists: [{ id: 4 }, { id: 141 }],
            attribs: { profile_id: "abc-123", legacy: "kept" },
          },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { id: 456 } }),
      } as Response)

    const result = await updateSubscriberById(456, {
      email: "new@example.com",
      name: "New Name",
      attributes: { profile_id: "abc-123", name: "New Name" },
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual({ found: true })
    }
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      "https://listmonk.test/api/subscribers/456",
      expect.objectContaining({ method: "GET" })
    )
    expect(fetchSpy).toHaveBeenLastCalledWith(
      "https://listmonk.test/api/subscribers/456",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          email: "new@example.com",
          name: "New Name",
          attribs: { profile_id: "abc-123", legacy: "kept", name: "New Name" },
          lists: [4, 141],
        }),
      })
    )
  })

  it("should report the subscriber as not found when Listmonk no longer has it", async () => {
    fetchSpy.mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: "Not Found",
      text: async () => "Subscriber not found",
    } as Response)

    const result = await updateSubscriberById(456, {
      email: "new@example.com",
      name: "New Name",
      attributes: {},
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual({ found: false })
    }
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it("should fail when the subscriber lookup errors", async () => {
    fetchSpy.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
      text: async () => "boom",
    } as Response)

    const result = await updateSubscriberById(456, {
      email: "new@example.com",
      name: "New Name",
      attributes: {},
    })

    expect(result.success).toBe(false)
  })

  it("should fail when Listmonk refuses the update", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: { id: 456, email: "old@example.com", lists: [], attribs: {} },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        statusText: "Conflict",
        text: async () => "E-mail already exists",
      } as Response)

    const result = await updateSubscriberById(456, {
      email: "taken@example.com",
      name: "New Name",
      attributes: {},
    })

    expect(result.success).toBe(false)
  })
})

describe("addSubscribersToListBulk", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("should add multiple subscribers to a list in a single API call", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ data: true }),
    } as Response)

    const result = await addSubscribersToListBulk([1, 2, 3, 4, 5], 10)

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://listmonk.test/api/subscribers/lists",
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({
          Authorization: "Basic dGVzdHVzZXI6dGVzdHBhc3M=",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          ids: [1, 2, 3, 4, 5],
          action: "add",
          target_list_ids: [10],
          status: "confirmed",
        }),
      })
    )
  })

  it("should handle empty subscriber list gracefully", async () => {
    const result = await addSubscribersToListBulk([], 10)

    expect(result.success).toBe(true)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("should fail when API returns error", async () => {
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 400,
      statusText: "Bad Request",
      text: async () => "Invalid subscriber IDs",
    } as Response)

    const result = await addSubscribersToListBulk([1, 2, 3], 10)

    expect(result.success).toBe(false)
    expect(result.errors?.[0]?.message).toContain("Failed to add subscribers to list")
  })

  it("should filter out invalid subscriber IDs (negative, zero, non-integer)", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ data: true }),
    } as Response)

    const result = await addSubscribersToListBulk([1, -1, 0, 2.5, 3, NaN], 10)

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://listmonk.test/api/subscribers/lists",
      expect.objectContaining({
        body: JSON.stringify({
          ids: [1, 3],
          action: "add",
          target_list_ids: [10],
          status: "confirmed",
        }),
      })
    )
  })

  it("should return success with no API call if all IDs are invalid", async () => {
    const result = await addSubscribersToListBulk([-1, 0, NaN], 10)

    expect(result.success).toBe(true)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("should deduplicate subscriber IDs", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ data: true }),
    } as Response)

    const result = await addSubscribersToListBulk([1, 2, 1, 3, 2, 3], 10)

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://listmonk.test/api/subscribers/lists",
      expect.objectContaining({
        body: JSON.stringify({
          ids: [1, 2, 3],
          action: "add",
          target_list_ids: [10],
          status: "confirmed",
        }),
      })
    )
  })

  it("should handle network errors", async () => {
    fetchSpy.mockRejectedValue(new Error("Network error"))

    const result = await addSubscribersToListBulk([1, 2, 3], 10)

    expect(result.success).toBe(false)
  })
})

describe("removeSubscribersFromListBulk", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("should remove multiple subscribers from a list in a single API call", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ data: true }),
    } as Response)

    const result = await removeSubscribersFromListBulk([1, 2, 2, -1, 3], 10)

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://listmonk.test/api/subscribers/lists",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          ids: [1, 2, 3],
          action: "remove",
          target_list_ids: [10],
        }),
      })
    )
  })

  it("should make no API call when there is no one to remove", async () => {
    const result = await removeSubscribersFromListBulk([], 10)

    expect(result.success).toBe(true)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("should fail when API returns error", async () => {
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 400,
      statusText: "Bad Request",
      text: async () => "Invalid subscriber IDs",
    } as Response)

    const result = await removeSubscribersFromListBulk([1, 2, 3], 10)

    expect(result.success).toBe(false)
    expect(result.errors?.[0]?.message).toContain(
      "Failed to remove subscribers from list"
    )
  })
})

describe("removeSubscriber", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("should query for subscriber by email first", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            results: [
              {
                id: 456,
                email: "unsubscribe@example.com",
                lists: [{ id: 1 }, { id: 4 }],
              },
            ],
          },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      } as Response)

    const result = await removeSubscriber("unsubscribe@example.com")

    expect(result.success).toBe(true)

    const expectedEncodedQuery = encodeURIComponent(
      "subscribers.email ILIKE 'unsubscribe@example.com' ESCAPE '\\'"
    )
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      `https://listmonk.test/api/subscribers?query=${expectedEncodedQuery}`,
      expect.objectContaining({
        method: "GET",
      })
    )
  })

  it("should remove subscriber from ALL lists using dedicated endpoint", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            results: [
              {
                id: 456,
                email: "unsubscribe@example.com",
                lists: [{ id: 1 }, { id: 4 }, { id: 7 }],
              },
            ],
          },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      } as Response)

    const result = await removeSubscriber("unsubscribe@example.com")

    expect(result.success).toBe(true)

    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      "https://listmonk.test/api/subscribers/lists",
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({
          Authorization: "Basic dGVzdHVzZXI6dGVzdHBhc3M=",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          ids: [456],
          action: "remove",
          target_list_ids: [1, 4, 7],
        }),
      })
    )
  })

  it("should handle subscriber not found gracefully", async () => {
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          results: [],
        },
      }),
    } as Response)

    const result = await removeSubscriber("nonexistent@example.com")

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it("should fail when query fails", async () => {
    fetchSpy.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
    } as Response)

    const result = await removeSubscriber("error@example.com")

    expect(result.success).toBe(false)
  })

  it("should fail when list removal fails", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            results: [
              {
                id: 456,
                email: "unsubscribe@example.com",
                lists: [{ id: 1 }],
              },
            ],
          },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: "Bad Request",
      } as Response)

    const result = await removeSubscriber("unsubscribe@example.com")

    expect(result.success).toBe(false)
  })
})

describe("unsubscribeSubscriber", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("should mark the given lists unsubscribed, keeping the memberships", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            results: [
              { id: 456, email: "leaving@example.com", lists: [{ id: 4 }, { id: 99 }] },
            ],
          },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      } as Response)

    const result = await unsubscribeSubscriber("leaving@example.com", [4, 141])

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      "https://listmonk.test/api/subscribers/lists",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          ids: [456],
          action: "unsubscribe",
          target_list_ids: [4, 141],
        }),
      })
    )
  })

  it("should do nothing when the subscriber is not in Listmonk", async () => {
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: { results: [] } }),
    } as Response)

    const result = await unsubscribeSubscriber("nobody@example.com", [4])

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it("should fail when Listmonk rejects the unsubscribe", async () => {
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: { results: [{ id: 456, email: "leaving@example.com", lists: [] }] },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        text: async () => "nope",
      } as Response)

    const result = await unsubscribeSubscriber("leaving@example.com", [4])

    expect(result.success).toBe(false)
    expect(result.errors?.[0]?.message).toContain("Failed to unsubscribe subscriber")
  })
})

describe("createCampaign", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("should create a campaign with correct data", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ data: { id: 456 } }),
    } as Response)

    const campaignData = {
      name: "Test Campaign",
      subject: "Test Subject",
      lists: [1, 2],
      body: "<p>Test content</p>",
    }

    const result = await createCampaign(campaignData)

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://listmonk.test/api/campaigns",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Basic dGVzdHVzZXI6dGVzdHBhc3M=",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify(campaignData),
      })
    )
  })

  it("should succeed but log error when API returns error", async () => {
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 400,
      statusText: "Bad Request",
    } as Response)

    const result = await createCampaign({ name: "Test", lists: [] })

    expect(result.success).toBe(true)
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining("Failed to create campaign")
    )
  })

  it("should fail when network error occurs", async () => {
    fetchSpy.mockRejectedValue(new Error("Network error"))

    const result = await createCampaign({ name: "Test", lists: [] })

    expect(result.success).toBe(false)
  })
})

describe("updateCampaignStatus", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("should update campaign status", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ data: { id: 456, status: "running" } }),
    } as Response)

    const result = await updateCampaignStatus(456, "running")

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://listmonk.test/api/campaigns/456/status",
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({
          Authorization: "Basic dGVzdHVzZXI6dGVzdHBhc3M=",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({ status: "running" }),
      })
    )
  })

  it("should succeed but log error when API returns error", async () => {
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
    } as Response)

    const result = await updateCampaignStatus(456, "paused")

    expect(result.success).toBe(true)
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining("Failed to update campaign status")
    )
  })

  it("should fail when network error occurs", async () => {
    fetchSpy.mockRejectedValue(new Error("Network error"))

    const result = await updateCampaignStatus(456, "cancelled")

    expect(result.success).toBe(false)
  })
})

describe("test-run guard", () => {
  let fetchSpy: MockInstance
  let configured: Record<string, unknown>

  const withEnv = async (overrides: Record<string, unknown>) => {
    const { ENV } = await import("varlock/env")
    Object.assign(ENV, overrides)
  }

  beforeEach(async () => {
    const { ENV } = await import("varlock/env")
    configured = { ...ENV }
    fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    } as Response)
  })

  afterEach(async () => {
    const { ENV } = await import("varlock/env")
    for (const key of Object.keys(ENV)) {
      Reflect.deleteProperty(ENV, key)
    }
    Object.assign(ENV, configured)
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("refuses a real host when a test runner is executing", async () => {
    await withEnv({
      NODE_ENV: "test",
      LISTMONK_API_URL: "https://newsletter.example.com",
    })

    const result = await testConnection()

    expect(result.success).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("refuses a real host from the e2e server, whose build says production", async () => {
    await withEnv({
      NODE_ENV: "production",
      E2E_MODE: true,
      LISTMONK_API_URL: "https://newsletter.example.com",
    })

    const result = await createCampaign({ name: "e2e" })

    expect(result.success).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it.each([
    "https://listmonk.test",
    "https://listmonk.invalid",
    "http://localhost:9000",
    "http://127.0.0.1:9000",
    "http://listmonk.localhost",
    "http://[::1]:9000",
  ])("lets a test run reach the reserved host %s", async (url) => {
    await withEnv({ NODE_ENV: "test", LISTMONK_API_URL: url })

    const result = await testConnection()

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledWith(`${url}/api/subscribers`, expect.anything())
  })

  it.each([
    "https://evil-localhost.com",
    "https://listmonk.test.example.com",
    "https://localhost.evil.com",
    "https://notlocalhost",
  ])("refuses %s, which only looks reserved", async (url) => {
    await withEnv({ NODE_ENV: "test", LISTMONK_API_URL: url })

    const result = await testConnection()

    expect(result.success).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("refuses a real host from the development server", async () => {
    await withEnv({
      APP_ENV: "development",
      NODE_ENV: "development",
      LISTMONK_API_URL: "https://newsletter.example.com",
    })

    const result = await testConnection()

    expect(result.success).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("refuses a real host from a production build served locally", async () => {
    await withEnv({
      APP_ENV: "development",
      NODE_ENV: "production",
      E2E_MODE: false,
      LISTMONK_API_URL: "https://newsletter.example.com",
    })

    const result = await testConnection()

    expect(result.success).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("refuses a real host from a script, which sets no environment", async () => {
    await withEnv({
      APP_ENV: undefined,
      NODE_ENV: undefined,
      LISTMONK_API_URL: "https://newsletter.example.com",
    })

    const result = await testConnection()

    expect(result.success).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("refuses a real host from the e2e server even when it says production", async () => {
    await withEnv({
      APP_ENV: "production",
      NODE_ENV: "production",
      E2E_MODE: true,
      LISTMONK_API_URL: "https://newsletter.example.com",
    })

    const result = await testConnection()

    expect(result.success).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it.each([
    "https://listmonk.test",
    "http://localhost:9000",
  ])("lets the development server reach the local Listmonk at %s", async (url) => {
    await withEnv({
      APP_ENV: "development",
      NODE_ENV: "development",
      LISTMONK_API_URL: url,
    })

    const result = await testConnection()

    expect(result.success).toBe(true)
  })

  it("lets the deployed production app reach a real host", async () => {
    await withEnv({
      APP_ENV: "production",
      NODE_ENV: "production",
      E2E_MODE: false,
      LISTMONK_API_URL: "https://newsletter.example.com",
    })

    const result = await testConnection()

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://newsletter.example.com/api/subscribers",
      expect.anything()
    )
  })
})

describe("test-address guard", () => {
  let fetchSpy: MockInstance
  let configured: Record<string, unknown>

  const subscriber = (email: string) => ({
    id: 7,
    email,
    name: "Someone",
    lists: [{ id: 4 }],
    attribs: {},
  })

  beforeEach(async () => {
    const { ENV } = await import("varlock/env")
    configured = { ...ENV }
    Object.assign(ENV, {
      APP_ENV: "production",
      NODE_ENV: "production",
      E2E_MODE: false,
      LISTMONK_API_URL: "https://newsletter.example.com",
    })
    fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ data: { ...subscriber("x"), results: [], id: 1 } }),
    } as Response)
  })

  afterEach(async () => {
    const { ENV } = await import("varlock/env")
    for (const key of Object.keys(ENV)) {
      Reflect.deleteProperty(ENV, key)
    }
    Object.assign(ENV, configured)
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  const testAddresses = [
    "test-1764600000-signup@example.com",
    "admin@example.com",
    "someone@mail.example.org",
    "someone@example.net",
    "someone@positiv.test",
    "someone@nowhere.invalid",
    "someone@machine.localhost",
    "someone@site.example",
    "Test-Run@EXAMPLE.COM",
    "someone@example.com.",
    " someone@example.com ",
  ]

  it.each(testAddresses)(
    "refuses to subscribe %s to the real Listmonk",
    async (email) => {
      const result = await addSubscriber({
        email,
        name: "Someone",
        lists: [4],
        attributes: {},
      })

      expect(result.success).toBe(false)
      expect(fetchSpy).not.toHaveBeenCalled()
    }
  )

  it.each(testAddresses)(
    "refuses to write %s onto a subscriber of the real Listmonk",
    async (email) => {
      const result = await updateSubscriberById(7, {
        email,
        name: "Someone",
        attributes: {},
      })

      expect(result.success).toBe(false)
      expect(fetchSpy).not.toHaveBeenCalled()
    }
  )

  it.each(testAddresses)(
    "refuses to update %s on the real Listmonk",
    async (email) => {
      const result = await setSubscriberAttribs(subscriber(email), {
        email_token: "t",
      })

      expect(result.success).toBe(false)
      expect(fetchSpy).not.toHaveBeenCalled()
    }
  )

  it.each([
    "someone@gmail.com",
    "someone@example.com.br",
    "someone@myexample.com",
    "someone@positiv.testing.com",
  ])("lets a real address like %s through", async (email) => {
    const result = await addSubscriber({
      email,
      name: "Someone",
      lists: [4],
      attributes: {},
    })

    expect(result.success).toBe(true)
  })

  it("lets a test address reach a local Listmonk", async () => {
    const { ENV } = await import("varlock/env")
    Object.assign(ENV, {
      APP_ENV: "development",
      NODE_ENV: "development",
      LISTMONK_API_URL: "http://localhost:9000",
    })

    const result = await addSubscriber({
      email: "admin@example.com",
      name: "Someone",
      lists: [5],
      attributes: {},
    })

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalled()
  })
})

describe("setSubscriberAttribs", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  it("puts the merged attributes by id in one call, keeping the email, name and lists", async () => {
    fetchSpy.mockResolvedValue({ ok: true, json: async () => ({}) } as Response)

    const result = await setSubscriberAttribs(
      {
        id: 7,
        email: "a@example.com",
        name: "A",
        lists: [{ id: 4 }, { id: 143 }],
        attribs: { profile_id: "p-1" },
      },
      { email_token: "tok" },
    )

    expect(result.success).toBe(true)
    expect(fetchSpy).toHaveBeenCalledOnce()
    const [url, init] = fetchSpy.mock.calls[0]
    expect(url).toBe("https://listmonk.test/api/subscribers/7")
    expect(init.method).toBe("PUT")
    expect(JSON.parse(init.body as string)).toEqual({
      email: "a@example.com",
      name: "A",
      attribs: { profile_id: "p-1", email_token: "tok" },
      lists: [4, 143],
    })
  })

  it("fails when Listmonk refuses", async () => {
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: "Server Error",
      text: async () => "boom",
    } as Response)

    const result = await setSubscriberAttribs(
      { id: 7, email: "a@example.com", name: "A", lists: [], attribs: {} },
      { email_token: "tok" },
    )

    expect(result.success).toBe(false)
  })
})

describe("subscriber by id", () => {
  let fetchSpy: MockInstance

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch")
  })

  afterEach(() => {
    fetchSpy.mockRestore()
    vi.clearAllMocks()
  })

  const okJson = (body: unknown) =>
    ({ ok: true, status: 200, json: async () => body }) as Response

  describe("getSubscriberById", () => {
    it("reads the subscriber with its status and memberships", async () => {
      const data = {
        id: 9,
        email: "a@example.com",
        name: "A",
        status: "blocklisted",
        lists: [{ id: 4, subscription_status: "unsubscribed" }],
        attribs: { profile_id: "p" },
      }
      fetchSpy.mockResolvedValue(okJson({ data }))

      const result = await getSubscriberById(9)

      expect(fetchSpy.mock.calls[0][0]).toBe(
        "https://listmonk.test/api/subscribers/9",
      )
      expect(result.success && result.data).toEqual(data)
    })

    it("answers null when Listmonk has no such subscriber", async () => {
      fetchSpy.mockResolvedValue({ ok: false, status: 404 } as Response)

      const result = await getSubscriberById(9)

      expect(result.success && result.data).toBeNull()
    })
  })

  describe("getSubscriberBounceCount", () => {
    it("counts the bounces recorded for the subscriber", async () => {
      fetchSpy.mockResolvedValue(okJson({ data: [{ id: 1 }, { id: 2 }] }))

      const result = await getSubscriberBounceCount(9)

      expect(fetchSpy.mock.calls[0][0]).toBe(
        "https://listmonk.test/api/subscribers/9/bounces",
      )
      expect(result.success && result.data).toBe(2)
    })

    it("counts none when the answer has no list", async () => {
      fetchSpy.mockResolvedValue(okJson({ data: null }))

      const result = await getSubscriberBounceCount(9)

      expect(result.success && result.data).toBe(0)
    })
  })

  describe("enableSubscriber", () => {
    it("puts the subscriber back to enabled, keeping everything else", async () => {
      fetchSpy.mockResolvedValue(okJson({}))

      await enableSubscriber({
        id: 9,
        email: "a@example.com",
        name: "A",
        lists: [{ id: 4 }],
        attribs: { profile_id: "p" },
      })

      const [url, init] = fetchSpy.mock.calls[0]
      expect(url).toBe("https://listmonk.test/api/subscribers/9")
      expect(init.method).toBe("PUT")
      expect(JSON.parse(init.body as string)).toEqual({
        email: "a@example.com",
        name: "A",
        status: "enabled",
        attribs: { profile_id: "p" },
        lists: [4],
      })
    })
  })

  describe("setListMembership", () => {
    it("drops the old membership and adds a confirmed one when turned on", async () => {
      fetchSpy.mockResolvedValue(okJson({}))

      const result = await setListMembership(9, 143, true)

      expect(result.success).toBe(true)
      expect(fetchSpy).toHaveBeenCalledTimes(2)
      expect(JSON.parse(fetchSpy.mock.calls[0][1].body as string)).toEqual({
        ids: [9],
        action: "remove",
        target_list_ids: [143],
      })
      expect(JSON.parse(fetchSpy.mock.calls[1][1].body as string)).toEqual({
        ids: [9],
        action: "add",
        target_list_ids: [143],
        status: "confirmed",
      })
    })

    it("marks the membership unsubscribed when turned off", async () => {
      fetchSpy.mockResolvedValue(okJson({}))

      await setListMembership(9, 4, false)

      expect(fetchSpy).toHaveBeenCalledOnce()
      expect(fetchSpy.mock.calls[0][0]).toBe(
        "https://listmonk.test/api/subscribers/lists",
      )
      expect(JSON.parse(fetchSpy.mock.calls[0][1].body as string)).toEqual({
        ids: [9],
        action: "unsubscribe",
        target_list_ids: [4],
      })
    })

    it("fails when Listmonk refuses", async () => {
      fetchSpy.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: "Server Error",
        text: async () => "boom",
      } as Response)

      const result = await setListMembership(9, 4, false)

      expect(result.success).toBe(false)
    })
  })
})
