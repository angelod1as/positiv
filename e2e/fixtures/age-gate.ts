import type { BrowserContext } from '@playwright/test'

import {
  AGE_CONFIRMED_COOKIE,
  AGE_CONFIRMED_VALUE,
} from '../../app/lib/request/age-gate-cookie'
import { getBaseUrl } from '../utils/run-context'

// Every public page asks a signed-out visitor whether they are 18 or older.
// The suite arrives as someone who already said yes, so the question never
// covers what a test came for; age-gate.spec.ts starts without it.
function ageConfirmedCookie() {
  return {
    name: AGE_CONFIRMED_COOKIE,
    value: AGE_CONFIRMED_VALUE,
    domain: new URL(getBaseUrl()).hostname,
    path: '/',
    expires: -1,
    httpOnly: true,
    secure: false,
    sameSite: 'Lax' as const,
  }
}

export function ageConfirmedState() {
  return { cookies: [ageConfirmedCookie()], origins: [] }
}

export async function confirmAge(context: BrowserContext) {
  await context.addCookies([ageConfirmedCookie()])
}
