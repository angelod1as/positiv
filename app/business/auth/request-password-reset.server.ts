import { ENV } from "varlock/env"
import type { z } from "zod"
import { appOrigin } from "~/lib/helpers/app-origin"
import { toCommitErrors } from "~/lib/helpers/to-commit-errors"
import { logger } from "~/lib/logger/logger.server"
import type { CommitResult } from "~types/forms/commit.types"
import paths from "~/lib/paths"
import { contextSchema, forgotPasswordSchema } from "./auth-schemas"
import { recordAuthAttempt } from "./auth-attempt-guard.server"
import { authText } from "./auth-copy.server"

const {
  auth: { LOGON_CALLBACK },
} = paths

type RequestPasswordResetProps = {
  answers: Record<string, unknown>
  context: z.infer<typeof contextSchema>
  ip?: string | null
}

export type RequestPasswordResetResult =
  | CommitResult
  | { ok: false; errors: []; message: string; rateLimited: true }

const rateLimited = async (): Promise<RequestPasswordResetResult> => ({
  ok: false,
  errors: [],
  message: await authText("resetRateLimited"),
  rateLimited: true,
})

export async function requestPasswordReset({
  answers,
  context,
  ip = null,
}: RequestPasswordResetProps): Promise<RequestPasswordResetResult> {
  const parsed = forgotPasswordSchema.safeParse(answers)

  if (!parsed.success) {
    return { ok: false, errors: toCommitErrors(parsed.error) }
  }

  // Both limits are counted before supabase is asked anything, so a refusal
  // says nothing about whether the e-mail has an account.
  if (!ip) {
    if (ENV.APP_ENV === "production") {
      logger.error(
        "Password reset without a client IP; the address limit was skipped",
      )
    }
  } else if (!(await recordAuthAttempt("reset_ip", ip))) {
    logger.warn(
      "[ADMIN] Refused password reset: too many requests from one address",
    )
    return rateLimited()
  }

  if (!(await recordAuthAttempt("reset_email", parsed.data.email))) {
    logger.warn(
      "[ADMIN] Refused password reset: too many requests for one e-mail",
    )
    return rateLimited()
  }

  const { supabase, host } = context

  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    { redirectTo: `${appOrigin(host)}${LOGON_CALLBACK}` },
  )

  // GoTrue only holds back a repeat e-mail to an address that has an account,
  // so telling the visitor would tell them the account exists.
  if (error?.code === "over_email_send_rate_limit") {
    logger.info("Password reset e-mail held back by supabase", { error })
    return { ok: true }
  }

  if (error) {
    logger.error("Password Reset Error", { error })
    return {
      ok: false,
      errors: [],
      message: await authText("resetRequestFailed"),
    }
  }

  return { ok: true }
}
