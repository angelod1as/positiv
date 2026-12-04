import type { CommitResult } from "~types/forms/commit.types"
import { redirect, type Params } from "react-router"
import { redirectWithError, redirectWithSuccess } from "remix-toast"
import type { z } from "zod"
import { ENV } from "varlock/env"
import { authText } from "./auth-copy.server"
import { errorsCopy } from "~/copy/errors"
import { appOrigin } from "~/lib/helpers/app-origin"
import { db } from "~/lib/supabase/db.server"
import { logger } from "~/lib/logger/logger.server"
import paths from "~/lib/paths"
import { createServerClient } from "~/lib/supabase/server"
import {
  contextSchema,
  getSupabaseSchema,
  registerUserSchema,
  userContextSchema,
} from "./auth-schemas"
import {
  isSignupDomainBlocked,
  recordSignupAttempt,
} from "./signup-guard.server"

const {
  root: { HOME },
  auth: { LOGIN, LOGON_CALLBACK },
  dash: {
    account: { CHANGE_PASSWORD },
  },
} = paths

// Cache for auth context per request to avoid redundant DB queries
const authCache = new WeakMap<Request, Promise<z.infer<typeof contextSchema>>>()

export const getSupabase = async (
  request: Request,
  _params: Params,
): Promise<z.infer<typeof getSupabaseSchema>> => {
  const { supabase, headers: supabaseHeaders } = createServerClient(request)
  return { supabaseHeaders, supabase }
}

async function _fetchContext(
  request: Request,
  params: Params,
): Promise<z.infer<typeof contextSchema>> {
  const { IS_PROD_IN_DEV: isProdInDev } = ENV

  const { supabase, supabaseHeaders } = await getSupabase(request, params)
  const host = request.headers.get("host")

  const { data: authData, error: authError } = await supabase.auth.getUser()

  const errorProps = {
    supabase,
    supabaseHeaders,
    host,
    currentUser: null,
    currentProfile: null,
    isProdInDev,
  }

  if (authError) {
    // Handle errors that indicate invalid/expired tokens
    const recoverableErrorMessages = [
      "Invalid Refresh Token",
      "Refresh Token Not Found",
      "User from sub claim in JWT does not exist",
      "missing destination name oauth_client_id",
    ]

    if (
      authError.code === "refresh_token_not_found" ||
      authError.code === "user_not_found" ||
      recoverableErrorMessages.some((msg) => authError.message?.includes(msg))
    ) {
      // Clear auth session by signing out properly
      await supabase.auth.signOut()
      return errorProps
    }

    if (!authError.message.includes("Auth session missing!")) {
      logger.error("AUTH error", {
        error: {
          code: authError.code,
          message: authError.message,
          status: authError.status,
        },
      })
      return errorProps
    }
  }

  if (!authData.user) {
    return {
      ...errorProps,
      currentUser: null,
      currentProfile: null,
    }
  }

  const { id: userId, email } = authData.user
  const currentUser = { id: userId, email }

  const { data: profileData, error: profileError } = await supabase
    .rpc("get_profile_with_roles", { user_id_input: userId })
    .single()

  if (profileError) {
    if (profileError.details !== "The result contains 0 rows") {
      logger.error("getCurrentProfile", { error: profileError })
    }

    return {
      ...errorProps,
      currentUser,
      currentProfile: null,
    }
  }

  if (!profileData) {
    return {
      ...errorProps,
      currentUser,
      currentProfile: null,
    }
  }

  const currentProfile = profileData

  return {
    supabase,
    supabaseHeaders,
    currentProfile,
    currentUser,
    isProdInDev,
    host,
  }
}

export const getContext = async (
  request: Request,
  params: Params,
): Promise<z.infer<typeof contextSchema>> => {
  // Check cache first
  const cached = authCache.get(request)
  if (cached) {
    return cached
  }

  // Create promise and cache immediately to handle concurrent calls
  const promise = _fetchContext(request, params)
  authCache.set(request, promise)

  return promise
}

export const getUserContext = async (
  request: Request,
  params: Params,
): Promise<z.infer<typeof userContextSchema>> => {
  const { currentUser, ...context } = await getContext(request, params)
  if (!currentUser) {
    // Where they were going, so the login can put them back. A private link
    // opened while signed out used to end at the dashboard with no explanation.
    const url = new URL(request.url)
    // The UTMs move to the login page, so a visit from an e-mail is attributed
    // even when the person gives up before signing in, and only once when not.
    const utm = [...url.searchParams].filter(([key]) => key.startsWith("utm_"))
    for (const [key] of utm) url.searchParams.delete(key)
    const destination = `${url.pathname}${url.search}`
    const login = `${LOGIN}?redirect_to=${encodeURIComponent(destination)}${utm.length ? `&${new URLSearchParams(utm)}` : ""}`

    throw await redirectWithError(login, await authText("loginRequired"))
  }
  return { ...context, currentUser }
}

export const getUserCodeContext = async (request: Request, params: Params) => {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get("code")
  if (!code) {
    throw await redirectWithError(HOME, await authText("missingResetCode"))
  }

  const { supabase, supabaseHeaders } = await getSupabase(request, params)

  const { error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    if (error.code === "invalid_credentials") {
      throw new Error(await authText("invalidCredentials"))
    }
    throw new Error(errorsCopy.auth.authFailed(error.code, error.message))
  }

  return redirect(CHANGE_PASSWORD, { headers: supabaseHeaders })
}

// Not a applySchema purposefully
export const logoutUser = async (context: z.infer<typeof contextSchema>) => {
  const { supabase } = context
  const { error } = await supabase.auth.signOut()

  if (error) {
    logger.error("Logout error", { error })
    throw new Error(errorsCopy.auth.logoutFailed(error.code, error.message))
  }

  return redirectWithSuccess(HOME, await authText("loggedOut"))
}

/**
 * A refused signup says why, so the page can report the refusal to analytics:
 * the messages alone would tie the event to the copy.
 */
export type RegisterResult =
  | Extract<CommitResult, { ok: true }>
  | (Extract<CommitResult, { ok: false }> & {
      refused?: "blocked_domain" | "rate_limited" | "claimed_profile"
    })

export const registerUser = async (
  values: z.infer<typeof registerUserSchema>,
  context: z.infer<typeof contextSchema>,
  ip: string | null,
): Promise<RegisterResult> => {
  const { supabase, host } = context

  const { over18, confirmPassword, captchaToken, ...data } = values

  if (await isSignupDomainBlocked(data.email)) {
    const domain = data.email.trim().toLowerCase().split("@").at(-1)
    logger.warn("[ADMIN] Refused signup from a blocked domain:", { domain })
    return {
      ok: false,
      errors: [
        { questionId: "email", message: await authText("signupDomainBlocked") },
      ],
      refused: "blocked_domain",
    }
  }

  // Supabase sees every signup coming from this server, so its own per-IP
  // limits cannot tell one visitor from another; the limit is ours to keep.
  // Only production runs behind Traefik; anywhere else no header is normal.
  if (!ip) {
    if (ENV.APP_ENV === "production") {
      logger.error("Signup without a client IP; the attempt limit was skipped")
    }
  } else if (!(await recordSignupAttempt(ip))) {
    logger.warn("[ADMIN] Refused signup: too many attempts from one address")
    return {
      ok: false,
      errors: [],
      message: await authText("signupRateLimited"),
      refused: "rate_limited",
    }
  }

  // Block signup only when a claimed profile (user_id IS NOT NULL) already exists for
  // this email. Orphan profiles (user_id = NULL, e.g. pre-imported contacts) are allowed
  // through — they will be linked to the new auth account during the agree-to-terms step.
  const normalizedEmail = data.email.toLowerCase().trim()
  const claimedProfile = await db
    .selectFrom("profiles")
    .select("id")
    .where("email", "=", normalizedEmail)
    .where("user_id", "is not", null)
    .executeTakeFirst()

  if (claimedProfile) {
    // Mask email for PII protection in logs (show first 3 chars + domain)
    const [localPart, domain] = normalizedEmail.split("@")
    const maskedEmail = `${localPart.slice(0, 3)}***@${domain}`

    // Log for admin debugging with masked PII
    logger.warn("[ADMIN] Blocked claimed profile signup:", {
      maskedEmail,
      profileId: claimedProfile.id,
    })

    // Note: this message differs from the "User already registered" path below,
    // which could theoretically allow email enumeration. Accepted as a UX tradeoff —
    // users with a claimed profile cannot use password reset without contacting support.
    return {
      ok: false,
      errors: [
        { questionId: "email", message: await authText("signupBlocked") },
      ],
      refused: "claimed_profile",
    }
  }

  const { error } = await supabase.auth.signUp({
    ...data,
    options: {
      captchaToken,
      emailRedirectTo: `${appOrigin(host)}${LOGON_CALLBACK}`,
    },
  })

  if (error) {
    // Reporting success here is the point: an address that already has an
    // account gets a password reset and the same confirmation screen as a new
    // one, so the form cannot be used to find out who is registered.
    if (error.message === "User already registered") {
      const resetError = await supabase.auth.resetPasswordForEmail(data.email, {
        redirectTo: `${appOrigin(host)}${LOGON_CALLBACK}`,
      })

      if (resetError.error) return { ok: false, errors: [] }

      return { ok: true }
    }

    // No question is to blame, so the runtime says the save failed and the
    // person keeps everything they typed.
    return { ok: false, errors: [] }
  }

  return { ok: true }
}
