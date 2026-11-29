/**
 * Site → Listmonk reconciliation of the Registered list (WEB-89).
 *
 * A consenting subscriber whose Registered membership vanished without an
 * unsubscribe record — deleted, not unsubscribed — is put back, and a profile
 * email that changed is carried to the same Listmonk subscriber by ID. Anyone
 * who left Registered or is blocklisted is never touched: those are refusals.
 *
 * Runs right before the Veterans sync, which only takes people active on
 * Registered and matches them by email.
 */

import { composable } from "composable-functions"
import { LISTMONK_REGISTERED_LIST_ID } from "~/lib/constants/constants"
import { logger } from "~/lib/logger/logger.server"
import { db } from "~/lib/supabase/db.server"
import { refreshNewsletterSubscriber } from "./auto-subscribe.server"
import { setListMembership } from "./listmonk-client.server"
import { getAllSubscribers, type ListSubscriber } from "./listmonk-lists.server"

const normalize = (email: string) => email.trim().toLowerCase()

async function reconcileOne(
  row: { profile_id: string; email: string },
  found: ListSubscriber,
): Promise<{ resubscribed: boolean; emailUpdated: boolean }> {
  let emailUpdated = false
  if (normalize(found.email) !== normalize(row.email)) {
    const refreshed = await refreshNewsletterSubscriber(row.profile_id)
    if (!refreshed.success) {
      throw new Error(
        refreshed.errors[0]?.message ?? "Failed to update subscriber email",
      )
    }
    emailUpdated = true
  }

  const onRegistered = found.lists.some(
    (list) => list.id === LISTMONK_REGISTERED_LIST_ID,
  )
  if (onRegistered) {
    return { resubscribed: false, emailUpdated }
  }

  const added = await setListMembership(
    found.id,
    LISTMONK_REGISTERED_LIST_ID,
    true,
  )
  if (!added.success) {
    throw new Error(
      added.errors[0]?.message ?? "Failed to put subscriber back on Registered",
    )
  }
  return { resubscribed: true, emailUpdated }
}

export const reconcileRegisteredList = composable(async () => {
  const consented = await db
    .selectFrom("newsletter_subscriptions as ns")
    .innerJoin("profiles as p", "p.id", "ns.profile_id")
    .select(["ns.profile_id", "ns.listmonk_subscriber_id", "p.email"])
    .where("ns.consent_given", "=", true)
    .where("ns.sync_status", "=", "synced")
    .execute()

  const all = await getAllSubscribers()
  if (!all.success) {
    throw new Error(
      all.errors[0]?.message ?? "Failed to read Listmonk subscribers",
    )
  }
  if (all.data.length === 0 && consented.length > 0) {
    throw new Error(
      `Refusing to reconcile: Listmonk returned no subscribers but ${consented.length} are synced on the site`,
    )
  }
  const byId = new Map(all.data.map((subscriber) => [subscriber.id, subscriber]))
  const byEmail = new Map(
    all.data.map((subscriber) => [normalize(subscriber.email), subscriber]),
  )

  const stats = { resubscribed: 0, emailsUpdated: 0, missing: 0, failed: 0 }

  for (const row of consented) {
    const storedId = row.listmonk_subscriber_id
    const found =
      (storedId !== null ? byId.get(storedId) : undefined) ??
      byEmail.get(normalize(row.email))

    if (!found) {
      await db
        .updateTable("newsletter_subscriptions")
        .set({ sync_status: "failed", retry_count: 0 })
        .where("profile_id", "=", row.profile_id)
        .where("sync_status", "=", "synced")
        .execute()
      stats.missing++
      continue
    }

    if (found.id !== storedId) {
      await db
        .updateTable("newsletter_subscriptions")
        .set({ listmonk_subscriber_id: found.id })
        .where("profile_id", "=", row.profile_id)
        .execute()
    }

    const registered = found.lists.find(
      (list) => list.id === LISTMONK_REGISTERED_LIST_ID,
    )
    if (
      found.status === "blocklisted" ||
      registered?.subscription_status === "unsubscribed"
    ) {
      continue
    }

    try {
      const outcome = await reconcileOne(row, found)
      if (outcome.resubscribed) stats.resubscribed++
      if (outcome.emailUpdated) stats.emailsUpdated++
    } catch (error) {
      stats.failed++
      logger.warn("Failed to reconcile a Registered subscriber", {
        profileId: row.profile_id,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return stats
})
