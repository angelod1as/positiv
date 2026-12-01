import { composable } from "composable-functions"
import { ENV } from "varlock/env"
import { logger } from "~/lib/logger/logger.server"
import {
  assertOnlyProductionReachesRealListmonk,
  isReservedHost,
} from "./listmonk-host-guard.server"

interface AddSubscriberParams {
  email: string
  name: string
  lists: number[]
  attributes: Record<string, unknown>
}

interface ListmonkSubscriber {
  id: number
  email: string
  name: string
  lists: Array<{ id: number }>
  attribs: Record<string, unknown>
}

interface ListmonkSearchResponse {
  data: {
    results: ListmonkSubscriber[]
  }
}

const RESERVED_TEST_DOMAINS = ["example.com", "example.net", "example.org"]
const RESERVED_TEST_TLDS = [".test", ".invalid", ".localhost", ".example"]

function isTestAddress(email: string) {
  const domain = email.slice(email.lastIndexOf("@") + 1).toLowerCase()

  return (
    RESERVED_TEST_DOMAINS.some(
      (reserved) => domain === reserved || domain.endsWith(`.${reserved}`)
    ) || RESERVED_TEST_TLDS.some((tld) => domain.endsWith(tld))
  )
}

function assertTestAddressStaysOffRealListmonk(email: string) {
  const { listmonkApiUrl } = getListmonkConfig()
  const { hostname } = new URL(listmonkApiUrl)

  if (isTestAddress(email) && !isReservedHost(hostname)) {
    throw new Error(
      `Refusing to write a test address to Listmonk at ${hostname}`
    )
  }
}

export function getListmonkConfig() {
  const {
    LISTMONK_API_URL: listmonkApiUrl,
    LISTMONK_API_USERNAME: listmonkApiUsername,
    LISTMONK_API_PASSWORD: listmonkApiPassword,
  } = ENV

  if (!listmonkApiUrl || !listmonkApiUsername || !listmonkApiPassword) {
    throw new Error("Listmonk API credentials not configured")
  }

  assertOnlyProductionReachesRealListmonk(listmonkApiUrl)

  const basicAuthHeader = `Basic ${Buffer.from(
    `${listmonkApiUsername}:${listmonkApiPassword}`
  ).toString("base64")}`

  const headers = {
    Authorization: basicAuthHeader,
    "Content-Type": "application/json",
  }

  return { listmonkApiUrl, headers }
}

export const testConnection = composable(async (): Promise<void> => {
  const { listmonkApiUrl, headers } = getListmonkConfig()
  await fetch(`${listmonkApiUrl}/api/subscribers`, { headers })
})

async function getSubscriberByEmail(
  email: string
): Promise<ListmonkSubscriber | null> {
  const { listmonkApiUrl, headers } = getListmonkConfig()

  const sanitizedEmail = email
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "''")
    .replace(/%/g, "\\%")
    .replace(/_/g, "\\_")

  const queryParam = `subscribers.email ILIKE '${sanitizedEmail}' ESCAPE '\\'`
  const encodedQuery = encodeURIComponent(queryParam)

  const response = await fetch(
    `${listmonkApiUrl}/api/subscribers?query=${encodedQuery}`,
    {
      method: "GET",
      headers,
    }
  )

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "Unable to read error body")
    throw new Error(
      `Failed to query subscriber: ${response.status} ${response.statusText}. Response: ${errorBody}`
    )
  }

  const data = (await response.json()) as ListmonkSearchResponse
  const subscribers = data.data.results

  return subscribers.length > 0 ? subscribers[0] : null
}

async function addSubscriberToLists(
  subscriberId: number,
  listIds: number[]
): Promise<void> {
  const { listmonkApiUrl, headers } = getListmonkConfig()

  const uniqueIds = Array.from(
    new Set(listIds.filter((id) => Number.isInteger(id) && id > 0))
  )

  if (uniqueIds.length === 0) {
    return
  }

  const response = await fetch(`${listmonkApiUrl}/api/subscribers/lists`, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      ids: [subscriberId],
      action: "add",
      target_list_ids: uniqueIds,
      status: "confirmed",
    }),
  })

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "Unable to read error body")
    throw new Error(
      `Failed to add subscriber to lists: ${response.status} ${response.statusText}. Response: ${errorBody}`
    )
  }
}

/**
 * Add multiple subscribers to a list in a single bulk API call
 * This is much more efficient than adding subscribers one-by-one
 */
export const addSubscribersToListBulk = composable(
  async (subscriberIds: number[], listId: number): Promise<void> => {
    if (ENV.E2E_MODE) {
      return
    }

    const validIds = Array.from(
      new Set(subscriberIds.filter((id) => Number.isInteger(id) && id > 0))
    )

    if (validIds.length === 0) {
      return
    }

    const { listmonkApiUrl, headers } = getListmonkConfig()

    const response = await fetch(`${listmonkApiUrl}/api/subscribers/lists`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        ids: validIds,
        action: "add",
        target_list_ids: [listId],
        status: "confirmed",
      }),
    })

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "Unable to read error body")
      throw new Error(
        `Failed to add subscribers to list: ${response.status} ${response.statusText}. Response: ${errorBody}`
      )
    }
  }
)

export const removeSubscribersFromListBulk = composable(
  async (subscriberIds: number[], listId: number): Promise<void> => {
    if (ENV.E2E_MODE) {
      return
    }

    const validIds = Array.from(
      new Set(subscriberIds.filter((id) => Number.isInteger(id) && id > 0))
    )

    if (validIds.length === 0) {
      return
    }

    const { listmonkApiUrl, headers } = getListmonkConfig()

    const response = await fetch(`${listmonkApiUrl}/api/subscribers/lists`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        ids: validIds,
        action: "remove",
        target_list_ids: [listId],
      }),
    })

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "Unable to read error body")
      throw new Error(
        `Failed to remove subscribers from list: ${response.status} ${response.statusText}. Response: ${errorBody}`
      )
    }
  }
)

export async function removeSubscriberFromList(
  subscriberId: number,
  listId: number
): Promise<void> {
  if (ENV.E2E_MODE) {
    return
  }

  const { listmonkApiUrl, headers } = getListmonkConfig()

  const response = await fetch(`${listmonkApiUrl}/api/subscribers/lists`, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      ids: [subscriberId],
      action: "remove",
      target_list_ids: [listId],
    }),
  })

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "Unable to read error body")
    throw new Error(
      `Failed to remove subscriber from list: ${response.status} ${response.statusText}. Response: ${errorBody}`
    )
  }
}

async function updateSubscriberAttributes(
  id: number,
  email: string,
  name: string,
  attributes: Record<string, unknown>,
  existingListIds: number[],
  existingAttribs?: Record<string, unknown>
): Promise<void> {
  const { listmonkApiUrl, headers } = getListmonkConfig()

  const mergedAttribs = { ...(existingAttribs ?? {}), ...attributes }

  const response = await fetch(`${listmonkApiUrl}/api/subscribers/${id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      email,
      name,
      attribs: mergedAttribs,
      lists: existingListIds,
    }),
  })

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "Unable to read error body")
    throw new Error(
      `Failed to update subscriber: ${response.status} ${response.statusText}. Response: ${errorBody}`
    )
  }
}

/**
 * Merges attributes into a subscriber already read from Listmonk, by its id,
 * in one call. The email, name and lists go back as they were read.
 */
export const setSubscriberAttribs = composable(
  async (
    subscriber: {
      id: number
      email: string
      name: string
      lists: Array<{ id: number }>
      attribs?: Record<string, unknown>
    },
    attributes: Record<string, unknown>,
  ): Promise<void> => {
    if (ENV.E2E_MODE) {
      return
    }

    assertTestAddressStaysOffRealListmonk(subscriber.email)

    await updateSubscriberAttributes(
      subscriber.id,
      subscriber.email,
      subscriber.name,
      attributes,
      subscriber.lists.map((list) => list.id),
      subscriber.attribs,
    )
  },
)

interface AddSubscriberResponse {
  data: {
    id: number
  }
}

export const addSubscriber = composable(
  async (params: AddSubscriberParams): Promise<{ subscriberId: number }> => {
    if (ENV.E2E_MODE) {
      return { subscriberId: 0 }
    }

    assertTestAddressStaysOffRealListmonk(params.email)

    const existingSubscriber = await getSubscriberByEmail(params.email)

    if (existingSubscriber) {
      await updateSubscriberAttributes(
        existingSubscriber.id,
        params.email,
        params.name,
        params.attributes,
        existingSubscriber.lists.map((list) => list.id),
        existingSubscriber.attribs
      )

      await addSubscriberToLists(existingSubscriber.id, params.lists)

      return { subscriberId: existingSubscriber.id }
    } else {
      const { listmonkApiUrl, headers } = getListmonkConfig()

      const response = await fetch(`${listmonkApiUrl}/api/subscribers`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          email: params.email,
          name: params.name,
          lists: params.lists,
          attribs: params.attributes,
        }),
      })

      if (!response.ok) {
        const errorBody = await response.text().catch(() => "Unable to read error body")
        throw new Error(
          `Failed to add subscriber: ${response.status} ${response.statusText}. Response: ${errorBody}`
        )
      }

      const responseData = await response.json() as AddSubscriberResponse
      return { subscriberId: responseData.data.id }
    }
  }
)

export const updateSubscriberById = composable(
  async (
    subscriberId: number,
    params: Omit<AddSubscriberParams, "lists">
  ): Promise<{ found: boolean }> => {
    if (ENV.E2E_MODE) {
      return { found: true }
    }

    assertTestAddressStaysOffRealListmonk(params.email)

    const { listmonkApiUrl, headers } = getListmonkConfig()

    const response = await fetch(
      `${listmonkApiUrl}/api/subscribers/${subscriberId}`,
      { method: "GET", headers }
    )

    if (response.status === 404) {
      return { found: false }
    }

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "Unable to read error body")
      throw new Error(
        `Failed to get subscriber: ${response.status} ${response.statusText}. Response: ${errorBody}`
      )
    }

    const { data: subscriber } = (await response.json()) as {
      data: ListmonkSubscriber
    }

    await updateSubscriberAttributes(
      subscriber.id,
      params.email,
      params.name,
      params.attributes,
      subscriber.lists.map((list) => list.id),
      subscriber.attribs
    )

    return { found: true }
  }
)

export const removeSubscriber = composable(
  async (email: string, options?: { force?: boolean }): Promise<void> => {
    if (!options?.force && ENV.E2E_MODE) {
      return
    }

    const existingSubscriber = await getSubscriberByEmail(email)

    if (!existingSubscriber) {
      return
    }

    const listIds = existingSubscriber.lists.map((list) => list.id)

    if (listIds.length === 0) {
      return
    }

    const { listmonkApiUrl, headers } = getListmonkConfig()

    const response = await fetch(`${listmonkApiUrl}/api/subscribers/lists`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        ids: [existingSubscriber.id],
        action: "remove",
        target_list_ids: listIds,
      }),
    })

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "Unable to read error body")
      throw new Error(
        `Failed to remove subscriber from lists: ${response.status} ${response.statusText}. Response: ${errorBody}`
      )
    }
  }
)

export const unsubscribeSubscriber = composable(
  async (email: string, listIds: number[]): Promise<void> => {
    if (ENV.E2E_MODE) {
      return
    }

    const existingSubscriber = await getSubscriberByEmail(email)

    if (!existingSubscriber) {
      return
    }

    const { listmonkApiUrl, headers } = getListmonkConfig()

    const response = await fetch(`${listmonkApiUrl}/api/subscribers/lists`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        ids: [existingSubscriber.id],
        action: "unsubscribe",
        target_list_ids: listIds,
      }),
    })

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "Unable to read error body")
      throw new Error(
        `Failed to unsubscribe subscriber: ${response.status} ${response.statusText}. Response: ${errorBody}`
      )
    }
  }
)

export const createCampaign = composable(
  async (data: Record<string, unknown>): Promise<void> => {
    const { listmonkApiUrl, headers } = getListmonkConfig()

    const response = await fetch(`${listmonkApiUrl}/api/campaigns`, {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      logger.error(
        `Failed to create campaign: ${response.status} ${response.statusText}`
      )
    }
  }
)

export const updateCampaignStatus = composable(
  async (id: number, status: string): Promise<void> => {
    const { listmonkApiUrl, headers } = getListmonkConfig()

    const response = await fetch(
      `${listmonkApiUrl}/api/campaigns/${id}/status`,
      {
        method: "PUT",
        headers,
        body: JSON.stringify({ status }),
      }
    )

    if (!response.ok) {
      logger.error(
        `Failed to update campaign status: ${response.status} ${response.statusText}`
      )
    }
  }
)

export interface ListmonkSubscriberDetails {
  id: number
  email: string
  name: string
  status: string
  lists: Array<{ id: number; subscription_status: string }>
  attribs: Record<string, unknown>
}

async function failed(response: Response, description: string): Promise<Error> {
  const errorBody = await response.text().catch(() => "Unable to read error body")
  return new Error(
    `Failed to ${description}: ${response.status} ${response.statusText}. Response: ${errorBody}`
  )
}

export const getSubscriberById = composable(
  async (subscriberId: number): Promise<ListmonkSubscriberDetails | null> => {
    if (ENV.E2E_MODE) {
      return null
    }

    const { listmonkApiUrl, headers } = getListmonkConfig()

    const response = await fetch(
      `${listmonkApiUrl}/api/subscribers/${subscriberId}`,
      { method: "GET", headers }
    )

    if (response.status === 404) {
      return null
    }

    if (!response.ok) {
      throw await failed(response, "get subscriber")
    }

    const { data } = (await response.json()) as {
      data: ListmonkSubscriberDetails
    }
    return data
  }
)

export const getSubscriberBounceCount = composable(
  async (subscriberId: number): Promise<number> => {
    if (ENV.E2E_MODE) {
      return 0
    }

    const { listmonkApiUrl, headers } = getListmonkConfig()

    const response = await fetch(
      `${listmonkApiUrl}/api/subscribers/${subscriberId}/bounces`,
      { method: "GET", headers }
    )

    if (!response.ok) {
      throw await failed(response, "get subscriber bounces")
    }

    const { data } = (await response.json()) as { data: unknown[] | null }
    return data?.length ?? 0
  }
)

/**
 * Lifts a block. The memberships stay as the block left them, unsubscribed;
 * each list is turned back on with setListMembership.
 */
export const enableSubscriber = composable(
  async (subscriber: {
    id: number
    email: string
    name: string
    lists: Array<{ id: number }>
    attribs: Record<string, unknown>
  }): Promise<void> => {
    if (ENV.E2E_MODE) {
      return
    }

    const { listmonkApiUrl, headers } = getListmonkConfig()

    const response = await fetch(
      `${listmonkApiUrl}/api/subscribers/${subscriber.id}`,
      {
        method: "PUT",
        headers,
        body: JSON.stringify({
          email: subscriber.email,
          name: subscriber.name,
          status: "enabled",
          attribs: subscriber.attribs,
          lists: subscriber.lists.map((list) => list.id),
        }),
      }
    )

    if (!response.ok) {
      throw await failed(response, "enable subscriber")
    }
  }
)

/**
 * Turning a list on drops the old membership before adding a confirmed one,
 * so it does not depend on how Listmonk treats an unsubscribed row. Turning it
 * off marks the membership unsubscribed, as Listmonk's own link does.
 */
export const setListMembership = composable(
  async (
    subscriberId: number,
    listId: number,
    subscribed: boolean
  ): Promise<void> => {
    if (ENV.E2E_MODE) {
      return
    }

    const { listmonkApiUrl, headers } = getListmonkConfig()

    const put = async (body: Record<string, unknown>) => {
      const response = await fetch(`${listmonkApiUrl}/api/subscribers/lists`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          ids: [subscriberId],
          target_list_ids: [listId],
          ...body,
        }),
      })
      if (!response.ok) {
        throw await failed(response, `update membership of list ${listId}`)
      }
    }

    if (subscribed) {
      await put({ action: "remove" })
      await put({ action: "add", status: "confirmed" })
    } else {
      await put({ action: "unsubscribe" })
    }
  }
)
