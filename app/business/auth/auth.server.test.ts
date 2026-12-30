import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ENV } from "varlock/env"
import { logger } from "~/lib/logger/logger.server"
import type { DBClient } from "~/types/utils/utils.types"
import { authSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadPublishedSystemCopy } from "~/business/cms/system-copy.server"
import { studioCopy } from "~/test/studio-copy"
import {
  getContext,
  getUserCodeContext,
  getUserContext,
  logoutUser,
  registerUser,
} from "./auth.server"
import {
  isSignupDomainBlocked,
  recordSignupAttempt,
} from "./signup-guard.server"

vi.mock("varlock/env", () => ({
  ENV: { IS_PROD_IN_DEV: false },
}))

vi.mock("~/lib/supabase/server", () => ({
  createServerClient: vi.fn(),
}))

vi.mock("remix-toast", () => ({
  redirectWithError: vi.fn(() => {
    throw new Response("", { status: 302, headers: { Location: "/dashboard" } })
  }),
  redirectWithSuccess: vi.fn(() => new Response("", { status: 302 })),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadPublishedSystemCopy: vi.fn(),
}))

vi.mock("~/lib/supabase/db.server", () => ({
  db: {
    selectFrom: vi.fn(),
  },
}))

vi.mock("./signup-guard.server", () => ({
  recordSignupAttempt: vi.fn(),
  isSignupDomainBlocked: vi.fn(),
}))

const CLIENT_IP = "203.0.113.7"

vi.mock("~/lib/logger/logger.server", () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}))

beforeEach(() => {
  vi.mocked(loadPublishedSystemCopy).mockResolvedValue(
    studioCopy(authSystemCopyPage),
  )
})

describe("getContext", () => {
  let mockSignOut: ReturnType<typeof vi.fn>

  beforeEach(() => {
    mockSignOut = vi.fn().mockResolvedValue({ error: null })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  const createMockSupabase = (
    error: {
      message?: string | null
      code?: string
      name?: string
      status?: number
    } | null,
    data: { user: null } | null = null,
  ) => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data,
        error,
      }),
      signOut: mockSignOut,
    },
  })

  it("should handle user_not_found error gracefully", async () => {
    const mockRequest = new Request("http://localhost:5173/")
    const mockParams = {}

    const mockSupabase = createMockSupabase({
      message: "User from sub claim in JWT does not exist",
      code: "user_not_found",
      name: "AuthApiError",
      status: 403,
    })

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    const result = await getContext(mockRequest, mockParams)

    expect(result.currentUser).toBeNull()
    expect(result.currentProfile).toBeNull()
    expect(mockSignOut).toHaveBeenCalledTimes(1)
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("should handle refresh_token_not_found error", async () => {
    const mockRequest = new Request("http://localhost:5173/")
    const mockParams = {}

    const mockSupabase = createMockSupabase({
      message: "Invalid Refresh Token: Refresh Token Not Found",
      code: "refresh_token_not_found",
    })

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    const result = await getContext(mockRequest, mockParams)

    expect(result.currentUser).toBeNull()
    expect(result.currentProfile).toBeNull()
    expect(mockSignOut).toHaveBeenCalledTimes(1)
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("should handle errors with missing code but matching message", async () => {
    const mockRequest = new Request("http://localhost:5173/")
    const mockParams = {}

    const mockSupabase = createMockSupabase({
      message: "Invalid Refresh Token: Some other message",
      code: undefined,
      name: "AuthError",
    })

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    const result = await getContext(mockRequest, mockParams)

    expect(result.currentUser).toBeNull()
    expect(result.currentProfile).toBeNull()
    expect(mockSignOut).toHaveBeenCalledTimes(1)
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("should handle malformed error objects gracefully", async () => {
    const mockRequest = new Request("http://localhost:5173/")
    const mockParams = {}

    // Malformed error with null message
    const mockSupabase = createMockSupabase({
      message: null,
      code: "refresh_token_not_found",
    })

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    const result = await getContext(mockRequest, mockParams)

    expect(result.currentUser).toBeNull()
    expect(result.currentProfile).toBeNull()
    expect(mockSignOut).toHaveBeenCalledTimes(1)
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("should handle missing oauth_client_id error gracefully", async () => {
    const mockRequest = new Request("http://localhost:5173/")
    const mockParams = {}

    const mockSupabase = createMockSupabase({
      message: "missing destination name oauth_client_id in *models.Session",
      code: "unexpected_failure",
      name: "AuthApiError",
      status: 500,
    })

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    const result = await getContext(mockRequest, mockParams)

    expect(result.currentUser).toBeNull()
    expect(result.currentProfile).toBeNull()
    expect(mockSignOut).toHaveBeenCalledTimes(1)
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("treats an unrelated auth error as signed out instead of redirecting", async () => {
    const mockRequest = new Request("http://localhost:5173/")
    const mockParams = {}

    const mockSupabase = createMockSupabase({
      message: "Some other error",
      code: "different_error",
    })

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    const { redirectWithError } = await import("remix-toast")

    const result = await getContext(mockRequest, mockParams)

    expect(result.currentUser).toBeNull()
    expect(result.currentProfile).toBeNull()
    expect(mockSignOut).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalledTimes(1)
    expect(redirectWithError).not.toHaveBeenCalled()
  })

  it("logs the auth error and nothing from the client, the headers or the session", async () => {
    const fakeToken = "fake-access-token-for-tests"
    const fakeEmail = "someone@example.invalid"
    const fakeCookie = "sb-fake-auth-token=fake-cookie-value"
    const mockRequest = new Request("http://localhost:5173/", {
      headers: { Cookie: fakeCookie },
    })

    const mockSupabase = {
      ...createMockSupabase({
        message: "Some other error",
        code: "different_error",
        name: "AuthApiError",
        status: 500,
      }),
      realtime: { accessTokenValue: fakeToken, email: fakeEmail },
    }

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: new Headers({ "Set-Cookie": fakeCookie }),
    })

    await getContext(mockRequest, {})

    expect(logger.error).toHaveBeenCalledWith("AUTH error", {
      error: {
        code: "different_error",
        message: "Some other error",
        status: 500,
      },
    })
    const logged = JSON.stringify(vi.mocked(logger.error).mock.calls)
    expect(logged).not.toContain(fakeToken)
    expect(logged).not.toContain(fakeEmail)
    expect(logged).not.toContain("fake-cookie-value")
  })

  it("should handle Auth session missing error without redirect", async () => {
    const mockRequest = new Request("http://localhost:5173/")
    const mockParams = {}

    const mockSupabase = createMockSupabase(
      {
        message: "Auth session missing!",
        code: undefined,
      },
      { user: null }, // Return data with null user
    )

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    const result = await getContext(mockRequest, mockParams)

    expect(result.currentUser).toBeNull()
    expect(result.currentProfile).toBeNull()
    expect(mockSignOut).not.toHaveBeenCalled()
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("should handle signOut failure gracefully", async () => {
    const mockRequest = new Request("http://localhost:5173/")
    const mockParams = {}

    // Mock signOut to fail
    mockSignOut.mockRejectedValue(new Error("SignOut failed"))

    const mockSupabase = createMockSupabase({
      message: "User from sub claim in JWT does not exist",
      code: "user_not_found",
    })

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    // Should not throw even if signOut fails
    await expect(getContext(mockRequest, mockParams)).rejects.toThrow(
      "SignOut failed",
    )
    expect(mockSignOut).toHaveBeenCalledTimes(1)
  })

  it("should cache auth results per request", async () => {
    const mockRequest = new Request("http://localhost:5173/")
    const mockParams = {}

    const mockUser = {
      id: "test-user-id",
      email: "test@example.com",
    }

    const mockProfile = {
      id: "test-profile-id",
      email: "test@example.com",
      basic_data_filled: true,
      created_at: "2025-01-01",
    }

    const mockGetUser = vi.fn().mockResolvedValue({
      data: { user: mockUser },
      error: null,
    })

    const mockRpc = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: mockProfile,
        error: null,
      }),
    })

    const mockSupabase = {
      auth: {
        getUser: mockGetUser,
        signOut: mockSignOut,
      },
      rpc: mockRpc,
    }

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    // First call
    const result1 = await getContext(mockRequest, mockParams)

    // Second call with same request - should use cache
    const result2 = await getContext(mockRequest, mockParams)

    // Should only call DB once
    expect(mockGetUser).toHaveBeenCalledTimes(1)
    expect(mockRpc).toHaveBeenCalledTimes(1)

    // Results should be identical
    expect(result1).toEqual(result2)
    expect(result1.currentUser?.id).toBe("test-user-id")
    expect(result1.currentProfile?.id).toBe("test-profile-id")
  })

  it("should not share cache between different requests", async () => {
    const mockRequest1 = new Request("http://localhost:5173/page1")
    const mockRequest2 = new Request("http://localhost:5173/page2")
    const mockParams = {}

    const mockUser = {
      id: "test-user-id",
      email: "test@example.com",
    }

    const mockProfile = {
      id: "test-profile-id",
      email: "test@example.com",
      basic_data_filled: true,
      created_at: "2025-01-01",
    }

    const mockGetUser = vi.fn().mockResolvedValue({
      data: { user: mockUser },
      error: null,
    })

    const mockRpc = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: mockProfile,
        error: null,
      }),
    })

    const mockSupabase = {
      auth: {
        getUser: mockGetUser,
        signOut: mockSignOut,
      },
      rpc: mockRpc,
    }

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    // Call with first request
    await getContext(mockRequest1, mockParams)

    // Call with second request - should NOT use cache
    await getContext(mockRequest2, mockParams)

    // Should call DB twice (once per request)
    expect(mockGetUser).toHaveBeenCalledTimes(2)
    expect(mockRpc).toHaveBeenCalledTimes(2)
  })

  it("should handle concurrent calls to same request correctly", async () => {
    const mockRequest = new Request("http://localhost:5173/")
    const mockParams = {}

    const mockUser = {
      id: "test-user-id",
      email: "test@example.com",
    }

    const mockProfile = {
      id: "test-profile-id",
      email: "test@example.com",
      basic_data_filled: true,
      created_at: "2025-01-01",
    }

    const mockGetUser = vi.fn().mockResolvedValue({
      data: { user: mockUser },
      error: null,
    })

    const mockRpc = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: mockProfile,
        error: null,
      }),
    })

    const mockSupabase = {
      auth: {
        getUser: mockGetUser,
        signOut: mockSignOut,
      },
      rpc: mockRpc,
    }

    const mockHeaders = new Headers()

    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: mockSupabase as unknown as DBClient,
      headers: mockHeaders,
    })

    // Make concurrent calls
    const [result1, result2, result3] = await Promise.all([
      getContext(mockRequest, mockParams),
      getContext(mockRequest, mockParams),
      getContext(mockRequest, mockParams),
    ])

    // Should only call DB once despite 3 concurrent calls
    expect(mockGetUser).toHaveBeenCalledTimes(1)
    expect(mockRpc).toHaveBeenCalledTimes(1)

    // All results should be identical
    expect(result1).toEqual(result2)
    expect(result2).toEqual(result3)
  })
})

describe("registerUser", () => {
  // Set up default Kysely mock to return no existing orphan profile
  beforeEach(async () => {
    vi.mocked(recordSignupAttempt).mockResolvedValue(true)
    vi.mocked(isSignupDomainBlocked).mockResolvedValue(false)
    const { db: kysely } = await import("~/lib/supabase/db.server")
    vi.mocked(kysely.selectFrom).mockReturnValue({
      select: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            executeTakeFirst: vi.fn().mockResolvedValue(undefined),
          }),
        }),
      }),
    } as never)
  })

  it("should pass captchaToken to Supabase signUp options", async () => {
    const mockSignUp = vi.fn().mockResolvedValue({ error: null })

    const mockSupabase = {
      auth: {
        signUp: mockSignUp,
      },
    }

    const values = {
      email: "test@example.com",
      password: "password123",
      confirmPassword: "password123",
      over18: true,
      captchaToken: "test-captcha-token",
    }

    const context = {
      supabase: mockSupabase as unknown as DBClient,
      host: "http://localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
    }

    await registerUser(values, context, CLIENT_IP)

    expect(mockSignUp).toHaveBeenCalledWith({
      email: "test@example.com",
      password: "password123",
      options: {
        captchaToken: "test-captcha-token",
        emailRedirectTo: "http://localhost:5173/auth/confirm",
      },
    })
  })

  it("should not include captchaToken, over18, or confirmPassword in signup data", async () => {
    const mockSignUp = vi.fn().mockResolvedValue({ error: null })

    const mockSupabase = {
      auth: {
        signUp: mockSignUp,
      },
    }

    const values = {
      email: "test@example.com",
      password: "password123",
      confirmPassword: "password123",
      over18: true,
      captchaToken: "test-captcha-token",
    }

    const context = {
      supabase: mockSupabase as unknown as DBClient,
      host: "http://localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
    }

    await registerUser(values, context, CLIENT_IP)

    const signUpCall = mockSignUp.mock.calls[0][0]
    expect(signUpCall).not.toHaveProperty("over18")
    expect(signUpCall).not.toHaveProperty("confirmPassword")
    expect(signUpCall).not.toHaveProperty("captchaToken")
    expect(signUpCall.options?.captchaToken).toBe("test-captcha-token")
  })

  it("should send password reset email when user already registered", async () => {
    const mockSignUp = vi
      .fn()
      .mockResolvedValue({ error: { message: "User already registered" } })
    const mockResetPassword = vi.fn().mockResolvedValue({ error: null })

    const mockSupabase = {
      auth: {
        signUp: mockSignUp,
        resetPasswordForEmail: mockResetPassword,
      },
    }

    const values = {
      email: "existing@example.com",
      password: "password123",
      confirmPassword: "password123",
      over18: true,
      captchaToken: "test-captcha-token",
    }

    const context = {
      supabase: mockSupabase as unknown as DBClient,
      host: "http://localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
    }

    const result = await registerUser(values, context, CLIENT_IP)

    expect(mockSignUp).toHaveBeenCalled()
    expect(mockResetPassword).toHaveBeenCalledWith("existing@example.com", {
      redirectTo: "http://localhost:5173/auth/confirm",
    })
    // Reporting success is the point: an address that already has an account
    // gets the same answer as a brand new one, so the form cannot be used to
    // find out who is registered.
    expect(result).toEqual({ ok: true })
  })

  it("should return error when password reset fails for existing user", async () => {
    const mockSignUp = vi
      .fn()
      .mockResolvedValue({ error: { message: "User already registered" } })
    const mockResetPassword = vi
      .fn()
      .mockResolvedValue({ error: { message: "Email service down" } })

    const mockSupabase = {
      auth: {
        signUp: mockSignUp,
        resetPasswordForEmail: mockResetPassword,
      },
    }

    const values = {
      email: "existing@example.com",
      password: "password123",
      confirmPassword: "password123",
      over18: true,
      captchaToken: "test-captcha-token",
    }

    const context = {
      supabase: mockSupabase as unknown as DBClient,
      host: "http://localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
    }

    const result = await registerUser(values, context, CLIENT_IP)

    // No question is to blame, so the runtime says the save failed and keeps
    // everything the person typed.
    expect(result).toEqual({ ok: false, errors: [] })
  })

  it("should return error for other signup errors", async () => {
    const mockSignUp = vi
      .fn()
      .mockResolvedValue({ error: { message: "Some other error" } })

    const mockSupabase = {
      auth: {
        signUp: mockSignUp,
      },
    }

    const values = {
      email: "test@example.com",
      password: "password123",
      confirmPassword: "password123",
      over18: true,
      captchaToken: "test-captcha-token",
    }

    const context = {
      supabase: mockSupabase as unknown as DBClient,
      host: "http://localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
    }

    const result = await registerUser(values, context, CLIENT_IP)

    expect(result).toEqual({ ok: false, errors: [] })
  })

  describe("names why it refused, for the page to report", () => {
    const values = {
      email: "pessoa@bloqueado.com",
      password: "password123",
      confirmPassword: "password123",
      over18: true,
      captchaToken: "test-captcha-token",
    }

    const context = () => ({
      supabase: { auth: { signUp: vi.fn() } } as unknown as DBClient,
      host: "http://localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
    })

    it("a blocked domain", async () => {
      vi.mocked(isSignupDomainBlocked).mockResolvedValue(true)

      const result = await registerUser(values, context(), CLIENT_IP)

      expect(result).toMatchObject({
        ok: false,
        errors: [{ questionId: "email", message: "Studio: signupDomainBlocked" }],
        refused: "blocked_domain",
      })
    })

    it("too many attempts from one address", async () => {
      vi.mocked(recordSignupAttempt).mockResolvedValue(false)

      const result = await registerUser(values, context(), CLIENT_IP)

      expect(result).toMatchObject({
        ok: false,
        message: "Studio: signupRateLimited",
        refused: "rate_limited",
      })
    })
  })

  it("should show error when email matches claimed profile (user_id IS NOT NULL)", async () => {
    const mockSignUp = vi.fn().mockResolvedValue({ error: null })

    const mockSupabase = {
      auth: {
        signUp: mockSignUp,
      },
    }

    // Mock Kysely to return an existing claimed profile (user_id IS NOT NULL)
    const { db: kysely } = await import("~/lib/supabase/db.server")
    const mockExecuteTakeFirst = vi
      .fn()
      .mockResolvedValue({ id: "claimed-profile-id" })
    const mockWhereUserId = vi.fn().mockReturnValue({
      executeTakeFirst: mockExecuteTakeFirst,
    })
    const mockWhereEmail = vi.fn().mockReturnValue({
      where: mockWhereUserId,
    })
    vi.mocked(kysely.selectFrom).mockReturnValue({
      select: vi.fn().mockReturnValue({
        where: mockWhereEmail,
      }),
    } as never)

    const values = {
      email: "claimed@example.com",
      password: "password123",
      confirmPassword: "password123",
      over18: true,
      captchaToken: "test-captcha-token",
    }

    const context = {
      supabase: mockSupabase as unknown as DBClient,
      host: "http://localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
    }

    const result = await registerUser(values, context, CLIENT_IP)

    expect(result.ok).toBe(false)
    expect(result).toEqual({
      ok: false,
      errors: [
        {
          questionId: "email",
          message: "Studio: signupBlocked",
        },
      ],
      refused: "claimed_profile",
    })

    expect(kysely.selectFrom).toHaveBeenCalledWith("profiles")
    expect(mockWhereEmail).toHaveBeenCalledWith("email", "=", "claimed@example.com")
    expect(mockWhereUserId).toHaveBeenCalledWith("user_id", "is not", null)
    expect(mockSignUp).not.toHaveBeenCalled()
  })

  it("should log admin notification when signup blocked for claimed profile", async () => {
    const mockSignUp = vi.fn().mockResolvedValue({ error: null })

    const mockSupabase = {
      auth: {
        signUp: mockSignUp,
      },
    }

    const { db: kysely } = await import("~/lib/supabase/db.server")
    const mockExecuteTakeFirst = vi
      .fn()
      .mockResolvedValue({ id: "claimed-profile-id" })
    const mockWhereUserId = vi.fn().mockReturnValue({
      executeTakeFirst: mockExecuteTakeFirst,
    })
    const mockWhereEmail = vi.fn().mockReturnValue({
      where: mockWhereUserId,
    })
    vi.mocked(kysely.selectFrom).mockReturnValue({
      select: vi.fn().mockReturnValue({
        where: mockWhereEmail,
      }),
    } as never)

    const values = {
      email: "claimed@example.com",
      password: "password123",
      confirmPassword: "password123",
      over18: true,
      captchaToken: "test-captcha-token",
    }

    const context = {
      supabase: mockSupabase as unknown as DBClient,
      host: "http://localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
    }

    await registerUser(values, context, CLIENT_IP)

    expect(logger.warn).toHaveBeenCalledWith(
      "[ADMIN] Blocked claimed profile signup:",
      expect.objectContaining({
        maskedEmail: "cla***@example.com",
        profileId: "claimed-profile-id",
      }),
    )
  })

  it("should allow signup when email matches orphan profile (user_id IS NULL)", async () => {
    const mockSignUp = vi.fn().mockResolvedValue({ error: null })

    const mockSupabase = {
      auth: {
        signUp: mockSignUp,
      },
    }

    // Mock Kysely to return NO claimed profile (orphan exists but has user_id=NULL)
    // The claimed profile check (user_id IS NOT NULL) returns undefined → allow signup
    const { db: kysely } = await import("~/lib/supabase/db.server")
    const mockExecuteTakeFirst = vi.fn().mockResolvedValue(undefined)
    const mockWhereUserId = vi.fn().mockReturnValue({
      executeTakeFirst: mockExecuteTakeFirst,
    })
    const mockWhereEmail = vi.fn().mockReturnValue({
      where: mockWhereUserId,
    })
    vi.mocked(kysely.selectFrom).mockReturnValue({
      select: vi.fn().mockReturnValue({
        where: mockWhereEmail,
      }),
    } as never)

    const values = {
      email: "orphan@example.com",
      password: "password123",
      confirmPassword: "password123",
      over18: true,
      captchaToken: "test-captcha-token",
    }

    const context = {
      supabase: mockSupabase as unknown as DBClient,
      host: "http://localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
    }

    const result = await registerUser(values, context, CLIENT_IP)

    expect(kysely.selectFrom).toHaveBeenCalledWith("profiles")
    expect(mockWhereEmail).toHaveBeenCalledWith("email", "=", "orphan@example.com")
    expect(mockWhereUserId).toHaveBeenCalledWith("user_id", "is not", null)
    expect(mockSignUp).toHaveBeenCalled()
    expect(result).toEqual({ ok: true })
  })

  it("should proceed with signup when email does not exist in profiles", async () => {
    const mockSignUp = vi.fn().mockResolvedValue({ error: null })

    const mockSupabase = {
      auth: {
        signUp: mockSignUp,
      },
    }

    // Mock Kysely to return no existing profile
    const { db: kysely } = await import("~/lib/supabase/db.server")
    const mockExecuteTakeFirst = vi.fn().mockResolvedValue(undefined)
    const mockWhereUserId = vi.fn().mockReturnValue({
      executeTakeFirst: mockExecuteTakeFirst,
    })
    const mockWhereEmail = vi.fn().mockReturnValue({
      where: mockWhereUserId,
    })
    vi.mocked(kysely.selectFrom).mockReturnValue({
      select: vi.fn().mockReturnValue({
        where: mockWhereEmail,
      }),
    } as never)

    const values = {
      email: "new@example.com",
      password: "password123",
      confirmPassword: "password123",
      over18: true,
      captchaToken: "test-captcha-token",
    }

    const context = {
      supabase: mockSupabase as unknown as DBClient,
      host: "http://localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
    }

    const result = await registerUser(values, context, CLIENT_IP)

    expect(kysely.selectFrom).toHaveBeenCalledWith("profiles")
    expect(mockWhereEmail).toHaveBeenCalledWith("email", "=", "new@example.com")
    expect(mockWhereUserId).toHaveBeenCalledWith("user_id", "is not", null)
    expect(mockSignUp).toHaveBeenCalled()
    expect(result).toEqual({ ok: true })
  })
})

describe("getUserContext", () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  const signedOutSupabase = () => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: null },
        error: { message: "Auth session missing!" },
      }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
  })

  it("names where the signed-out visitor was going", async () => {
    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: signedOutSupabase() as unknown as DBClient,
      headers: new Headers(),
    })

    const { redirectWithError } = await import("remix-toast")

    await expect(
      getUserContext(new Request("http://localhost:5173/convite/abc"), {}),
    ).rejects.toThrow()

    expect(redirectWithError).toHaveBeenCalledWith(
      "/entrar?redirect_to=%2Fconvite%2Fabc",
      "Studio: loginRequired",
    )
  })

  it("keeps the query string of the page it was turned away from", async () => {
    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: signedOutSupabase() as unknown as DBClient,
      headers: new Headers(),
    })

    const { redirectWithError } = await import("remix-toast")

    await expect(
      getUserContext(new Request("http://localhost:5173/dashboard/1/regras?q=2"), {}),
    ).rejects.toThrow()

    expect(redirectWithError).toHaveBeenCalledWith(
      "/entrar?redirect_to=%2Fdashboard%2F1%2Fregras%3Fq%3D2",
      expect.any(String),
    )
  })

  it("encodes the destination as before when it carries no UTMs", async () => {
    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: signedOutSupabase() as unknown as DBClient,
      headers: new Headers(),
    })

    const { redirectWithError } = await import("remix-toast")

    await expect(
      getUserContext(new Request("http://localhost:5173/dashboard?q=a%20b(1)"), {}),
    ).rejects.toThrow()

    expect(redirectWithError).toHaveBeenCalledWith(
      `/entrar?redirect_to=${encodeURIComponent("/dashboard?q=a%20b(1)")}`,
      expect.any(String),
    )
  })

  it("moves the UTMs onto the login page so the click is attributed once", async () => {
    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: signedOutSupabase() as unknown as DBClient,
      headers: new Headers(),
    })

    const { redirectWithError } = await import("remix-toast")

    await expect(
      getUserContext(
        new Request(
          "http://localhost:5173/dashboard?utm_source=email&utm_medium=transactional&utm_campaign=payment-confirmed&q=2",
        ),
        {},
      ),
    ).rejects.toThrow()

    expect(redirectWithError).toHaveBeenCalledWith(
      "/entrar?redirect_to=%2Fdashboard%3Fq%3D2&utm_source=email&utm_medium=transactional&utm_campaign=payment-confirmed",
      expect.any(String),
    )
  })

  it("brings someone signed out back to the party's rules link after the login (WEB-179)", async () => {
    const { createServerClient } = await import("~/lib/supabase/server")
    vi.mocked(createServerClient).mockReturnValue({
      supabase: signedOutSupabase() as unknown as DBClient,
      headers: new Headers(),
    })

    const { redirectWithError } = await import("remix-toast")
    const party = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"

    await expect(
      getUserContext(
        new Request(
          `http://localhost:5173/dashboard/regras?festa=${party}&utm_source=whatsapp&utm_medium=grupo&utm_campaign=regras`,
        ),
        {},
      ),
    ).rejects.toThrow()

    expect(redirectWithError).toHaveBeenCalledWith(
      `/entrar?redirect_to=${encodeURIComponent(`/dashboard/regras?festa=${party}`)}&utm_source=whatsapp&utm_medium=grupo&utm_campaign=regras`,
      expect.any(String),
    )
  })
})

describe("registerUser signup guard", () => {
  const values = {
    email: "someone@example.com",
    password: "password123",
    confirmPassword: "password123",
    over18: true,
    captchaToken: "test-captcha-token",
  }

  const contextWith = (signUp: ReturnType<typeof vi.fn>) => ({
    supabase: { auth: { signUp } } as unknown as DBClient,
    host: "http://localhost:5173",
    supabaseHeaders: new Headers(),
    currentUser: null,
    currentProfile: null,
  })

  beforeEach(async () => {
    vi.clearAllMocks()
    vi.mocked(recordSignupAttempt).mockResolvedValue(true)
    vi.mocked(isSignupDomainBlocked).mockResolvedValue(false)
    const { db: kysely } = await import("~/lib/supabase/db.server")
    vi.mocked(kysely.selectFrom).mockReturnValue({
      select: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            executeTakeFirst: vi.fn().mockResolvedValue(undefined),
          }),
        }),
      }),
    } as never)
  })

  it("counts the attempt against the address it came from", async () => {
    const signUp = vi.fn().mockResolvedValue({ error: null })

    const result = await registerUser(values, contextWith(signUp), CLIENT_IP)

    expect(recordSignupAttempt).toHaveBeenCalledWith(CLIENT_IP)
    expect(result).toEqual({ ok: true })
    expect(signUp).toHaveBeenCalled()
  })

  it("refuses an address over the limit without signing anyone up", async () => {
    vi.mocked(recordSignupAttempt).mockResolvedValue(false)
    const signUp = vi.fn().mockResolvedValue({ error: null })

    const result = await registerUser(values, contextWith(signUp), CLIENT_IP)

    expect(result).toEqual({
      ok: false,
      errors: [],
      message: "Studio: signupRateLimited",
      refused: "rate_limited",
    })
    expect(signUp).not.toHaveBeenCalled()
  })

  it("logs a refused address without the address or the e-mail", async () => {
    vi.mocked(recordSignupAttempt).mockResolvedValue(false)

    await registerUser(values, contextWith(vi.fn()), CLIENT_IP)

    expect(logger.warn).toHaveBeenCalled()
    const logged = JSON.stringify(vi.mocked(logger.warn).mock.calls)
    expect(logged).not.toContain(CLIENT_IP)
    expect(logged).not.toContain("someone")
  })

  it("refuses a blocked domain on the e-mail question without signing anyone up", async () => {
    vi.mocked(isSignupDomainBlocked).mockResolvedValue(true)
    const signUp = vi.fn().mockResolvedValue({ error: null })

    const result = await registerUser(
      { ...values, email: "someone@aol.com" },
      contextWith(signUp),
      CLIENT_IP,
    )

    expect(isSignupDomainBlocked).toHaveBeenCalledWith("someone@aol.com")
    expect(result).toEqual({
      ok: false,
      errors: [
        {
          questionId: "email",
          message: "Studio: signupDomainBlocked",
        },
      ],
      refused: "blocked_domain",
    })
    expect(signUp).not.toHaveBeenCalled()
  })

  it("does not count a blocked domain against the address", async () => {
    vi.mocked(isSignupDomainBlocked).mockResolvedValue(true)

    await registerUser(
      { ...values, email: "someone@aol.com" },
      contextWith(vi.fn()),
      CLIENT_IP,
    )

    // Several people behind one carrier address mistyping into a blocked
    // provider must not use up the turns of everyone else on it.
    expect(recordSignupAttempt).not.toHaveBeenCalled()
  })

  it("logs a blocked domain with the domain only", async () => {
    vi.mocked(isSignupDomainBlocked).mockResolvedValue(true)

    await registerUser(
      { ...values, email: "someone@aol.com" },
      contextWith(vi.fn()),
      CLIENT_IP,
    )

    const logged = JSON.stringify(vi.mocked(logger.warn).mock.calls)
    expect(logged).toContain("aol.com")
    expect(logged).not.toContain("someone")
    expect(logged).not.toContain(CLIENT_IP)
  })

  const runningIn = (env: string | undefined) => {
    ;(ENV as { APP_ENV?: string }).APP_ENV = env
  }

  afterEach(() => runningIn(undefined))

  it("signs up without the limit when no address is known", async () => {
    const signUp = vi.fn().mockResolvedValue({ error: null })

    const result = await registerUser(values, contextWith(signUp), null)

    expect(recordSignupAttempt).not.toHaveBeenCalled()
    expect(result).toEqual({ ok: true })
  })

  it("logs a missing address in production, where the proxy always sets one", async () => {
    runningIn("production")

    await registerUser(
      values,
      contextWith(vi.fn().mockResolvedValue({ error: null })),
      null,
    )

    expect(logger.error).toHaveBeenCalled()
  })

  it("stays quiet about a missing address outside production, where no proxy runs", async () => {
    runningIn("development")

    await registerUser(
      values,
      contextWith(vi.fn().mockResolvedValue({ error: null })),
      null,
    )

    expect(logger.error).not.toHaveBeenCalled()
  })

  it("still refuses a blocked domain when no address is known", async () => {
    vi.mocked(isSignupDomainBlocked).mockResolvedValue(true)
    const signUp = vi.fn()

    const result = await registerUser(
      { ...values, email: "someone@aol.com" },
      contextWith(signUp),
      null,
    )

    expect(result.ok).toBe(false)
    expect(signUp).not.toHaveBeenCalled()
  })
})

describe("logoutUser", () => {
  it("says goodbye with the text published in the Studio", async () => {
    const { redirectWithSuccess } = await import("remix-toast")
    const supabase = {
      auth: { signOut: vi.fn().mockResolvedValue({ error: null }) },
    } as unknown as DBClient

    await logoutUser({
      supabase,
      host: "localhost:5173",
      supabaseHeaders: new Headers(),
      currentUser: null,
      currentProfile: null,
      isProdInDev: false,
    })

    expect(redirectWithSuccess).toHaveBeenCalledWith("/", "Studio: loggedOut")
  })
})

describe("getUserCodeContext", () => {
  it("says the reset link lacked its code with the text published in the Studio", async () => {
    const { redirectWithError } = await import("remix-toast")

    await expect(
      getUserCodeContext(new Request("http://localhost:5173/x"), {}),
    ).rejects.toBeInstanceOf(Response)

    expect(redirectWithError).toHaveBeenCalledWith("/", "Studio: missingResetCode")
  })
})
