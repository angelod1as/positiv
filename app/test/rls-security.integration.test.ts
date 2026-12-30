import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { sql } from "kysely"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import {
  createTestAuthUser,
  createTestEvent,
  createTestEventParticipant,
  createTestProfile,
  runAsAuthenticatedUser,
} from "~/test/db-test-utils"

describe("RLS Security - Integration Tests", () => {
  const { tracker, kysely: db } = setupIntegrationTest()

  beforeEach(async () => {
    tracker.clear()
    await db.deleteFrom("event_newsletter_campaigns").execute()
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, db)
  })

  describe("event_newsletter_campaigns RLS policies", () => {
    it("should have RLS enabled on event_newsletter_campaigns table", async () => {
      const { rows } = await sql<{ relrowsecurity: boolean }>`
        SELECT c.relrowsecurity
        FROM pg_class c
        INNER JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
        AND c.relname = 'event_newsletter_campaigns'
      `.execute(db)

      const result = rows[0]
      expect(result).toBeDefined()
      expect(result?.relrowsecurity).toBe(true)
    })

    it("should allow service role to insert into event_newsletter_campaigns", async () => {
      const event = await createTestEvent(tracker, db, {
        title: "Test Event for Campaign",
        event_status: "Registration Open",
      })

      const result = await db
        .insertInto("event_newsletter_campaigns")
        .values({
          event_id: event.id,
          campaign_is_created: false,
          campaign_is_sent: false,
          times_attempted: 0,
        })
        .returningAll()
        .executeTakeFirst()

      expect(result).toBeDefined()
      expect(result?.event_id).toBe(event.id)
    })

    it("should allow service role to select from event_newsletter_campaigns", async () => {
      const result = await db
        .selectFrom("event_newsletter_campaigns")
        .selectAll()
        .execute()

      expect(Array.isArray(result)).toBe(true)
    })
  })

  describe("Function search_path security", () => {
    const functionsToTest = [
      "add_user_role",
      "update_profile_email",
      "get_admin_user_ids",
      "update_newsletter_subscriptions_updated_at",
      "update_event_statuses_automatically",
      "get_vault_secret",
      "update_veteran_status",
      "get_profile_with_roles",
      "authorize",
    ]

    functionsToTest.forEach((functionName) => {
      it(`should have search_path set to empty string for ${functionName}`, async () => {
        const { rows } = await sql<{ proconfig: string[] | null }>`
          SELECT p.proconfig
          FROM pg_proc p
          INNER JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public'
          AND p.proname = ${functionName}
        `.execute(db)

        const result = rows[0]
        expect(result).toBeDefined()
        expect(result?.proconfig).toBeDefined()

        const hasEmptySearchPath = result?.proconfig?.some((config: string) =>
          config === 'search_path=""'
        )
        expect(hasEmptySearchPath).toBe(true)
      })
    })
  })

  describe("SECURITY DEFINER function execute privileges", () => {
    // Every public SECURITY DEFINER function runs with postgres privileges and
    // is reachable over PostgREST at /rest/v1/rpc/<name>, so anon and
    // authenticated must hold EXECUTE only where the client genuinely calls it.
    const allowedGrantees: Record<string, string[]> = {
      get_profile_with_roles: ["authenticated"],
      authorize: ["authenticated"],
    }

    it("should not grant EXECUTE to anon or authenticated beyond the allowlist", async () => {
      const { rows } = await sql<{
        signature: string
        proname: string
        anon_can_execute: boolean
        authed_can_execute: boolean
      }>`
        SELECT p.oid::regprocedure::text AS signature,
               p.proname,
               has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
               has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authed_can_execute
        FROM pg_proc p
        INNER JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
        AND p.prosecdef
        AND NOT EXISTS (
          SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e'
        )
        ORDER BY p.proname
      `.execute(db)

      expect(rows.length).toBeGreaterThan(0)

      const unexpectedGrants = rows.flatMap((row) => {
        const allowed = allowedGrantees[row.proname] ?? []

        return [
          ...(row.anon_can_execute && !allowed.includes("anon")
            ? [`anon can execute ${row.signature}`]
            : []),
          ...(row.authed_can_execute && !allowed.includes("authenticated")
            ? [`authenticated can execute ${row.signature}`]
            : []),
        ]
      })

      expect(unexpectedGrants).toEqual([])
    })

    it("should keep EXECUTE for the roles the allowlist documents", async () => {
      const { rows } = await sql<{
        proname: string
        anon_can_execute: boolean
        authed_can_execute: boolean
      }>`
        SELECT p.proname,
               has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
               has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authed_can_execute
        FROM pg_proc p
        INNER JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
        AND p.proname IN ('get_profile_with_roles', 'authorize')
      `.execute(db)

      expect(rows.length).toBe(2)

      rows.forEach((row) => {
        expect(row.authed_can_execute).toBe(true)
        expect(row.anon_can_execute).toBe(false)
      })
    })
  })

  describe("get_profile_with_roles caller scoping", () => {
    // The function is SECURITY DEFINER and takes the user id as an argument, so
    // the grant alone does not stop one signed-in user from reading another
    // user's cpf, rg, phone and date of birth. The guard lives in the body.
    // One CPF per profile is enforced, and the victim's must differ from the
    // caller's for the victim to exist at all.
    let cpfCounter = 0
    const createUserWithProfile = async (label: string) => {
      const email = `pos539-${label}-${Date.now()}@example.com`
      const userId = await createTestAuthUser(email, "test1234", tracker)

      await createTestProfile(tracker, db, {
        user_id: userId,
        email,
        full_name: `POS-539 ${label}`,
        cpf: String(12345678900 + ++cpfCounter),
      })

      return { userId, email }
    }

    it("should return the caller's own profile", async () => {
      const caller = await createUserWithProfile("self")

      const { rows } = await runAsAuthenticatedUser(db, caller.userId, (trx) =>
        sql<{ email: string }>`
          SELECT email FROM public.get_profile_with_roles(${caller.userId}::uuid)
        `.execute(trx),
      )

      expect(rows).toHaveLength(1)
      expect(rows[0]?.email).toBe(caller.email)
    })

    it("should refuse to return another user's profile", async () => {
      const caller = await createUserWithProfile("caller")
      const victim = await createUserWithProfile("victim")

      await expect(
        runAsAuthenticatedUser(db, caller.userId, (trx) =>
          sql`
            SELECT cpf FROM public.get_profile_with_roles(${victim.userId}::uuid)
          `.execute(trx),
        ),
      ).rejects.toThrow(/own profile/i)
    })
  })

  describe("Participant writes to registrations, subscriptions and profiles", () => {
    // The server writes these tables through Kysely as the owner, and the e2e
    // helpers as service_role. A participant holding their session and the anon
    // key must not: on their own registration they could mark themselves
    // attended, staff or paid, on their subscription rewrite the sync state, and
    // on their profile store a CPF the server never validated.
    const tables = [
      "event_participants",
      "newsletter_subscriptions",
      "profiles",
    ] as const
    const writes = ["INSERT", "UPDATE", "DELETE", "TRUNCATE"] as const

    it("should grant anon and authenticated no write on any of them", async () => {
      // has_table_privilege does not see a grant on a single column, which
      // would let a participant write that column all the same.
      const { rows } = await sql<{
        role: string
        table_name: string
        privilege: string
        granted: boolean
      }>`
        SELECT r.role, t.table_name, w.privilege,
               CASE WHEN w.privilege IN ('INSERT', 'UPDATE')
                 THEN has_any_column_privilege(r.role, 'public.' || t.table_name, w.privilege)
                 ELSE has_table_privilege(r.role, 'public.' || t.table_name, w.privilege)
               END AS granted
          FROM unnest(ARRAY['anon', 'authenticated']) AS r(role)
         CROSS JOIN unnest(${sql.val([...tables])}::text[]) AS t(table_name)
         CROSS JOIN unnest(${sql.val([...writes])}::text[]) AS w(privilege)
      `.execute(db)

      expect(rows).toHaveLength(2 * tables.length * writes.length)
      expect(rows.filter((row) => row.granted)).toEqual([])
    })

    const createParticipant = async () => {
      const email = `web47-${Date.now()}-${Math.random()}@example.com`
      const userId = await createTestAuthUser(email, "test1234", tracker)
      const profile = await createTestProfile(tracker, db, {
        user_id: userId,
        email,
        full_name: "WEB-47 Participant",
      })
      const event = await createTestEvent(tracker, db, {
        title: "WEB-47 Event",
        event_status: "Registration Open",
      })
      const registration = await createTestEventParticipant(tracker, db, {
        event_id: event.id,
        profile_id: profile.id,
        is_user_applied: true,
      })
      await db
        .insertInto("newsletter_subscriptions")
        .values({ profile_id: profile.id, consent_given: true })
        .execute()

      return { userId, profile, registration }
    }

    it("should still let a participant read their own registration", async () => {
      const { userId, registration } = await createParticipant()

      const rows = await runAsAuthenticatedUser(db, userId, (trx) =>
        trx
          .selectFrom("event_participants")
          .select("id")
          .where("id", "=", registration.id)
          .execute(),
      )

      expect(rows).toEqual([{ id: registration.id }])
    })

    it("should refuse a participant inserting a registration", async () => {
      const { userId, profile } = await createParticipant()
      const event = await createTestEvent(tracker, db, {
        title: "WEB-47 Second Event",
        event_status: "Registration Open",
      })

      await expect(
        runAsAuthenticatedUser(db, userId, (trx) =>
          trx
            .insertInto("event_participants")
            .values({ event_id: event.id, profile_id: profile.id })
            .execute(),
        ),
      ).rejects.toThrow(/permission denied for table event_participants/)
    })

    it.each([
      { attendance_status: "attended" },
      { spot_type: "staff" },
      { application_status: "paid" },
    ] as const)(
      "should refuse a participant setting %o on their registration",
      async (change) => {
        const { userId, registration } = await createParticipant()

        await expect(
          runAsAuthenticatedUser(db, userId, (trx) =>
            trx
              .updateTable("event_participants")
              .set(change)
              .where("id", "=", registration.id)
              .execute(),
          ),
        ).rejects.toThrow(/permission denied for table event_participants/)
      },
    )

    it("should refuse a participant deleting their registration", async () => {
      const { userId, registration } = await createParticipant()

      await expect(
        runAsAuthenticatedUser(db, userId, (trx) =>
          trx
            .deleteFrom("event_participants")
            .where("id", "=", registration.id)
            .execute(),
        ),
      ).rejects.toThrow(/permission denied for table event_participants/)
    })

    it("should refuse a participant rewriting their subscription", async () => {
      const { userId, profile } = await createParticipant()

      await expect(
        runAsAuthenticatedUser(db, userId, (trx) =>
          trx
            .updateTable("newsletter_subscriptions")
            .set({ sync_status: "synced", listmonk_subscriber_id: 1 })
            .where("profile_id", "=", profile.id)
            .execute(),
        ),
      ).rejects.toThrow(/permission denied for table newsletter_subscriptions/)
    })

    it("should refuse a participant deleting their subscription", async () => {
      const { userId, profile } = await createParticipant()

      await expect(
        runAsAuthenticatedUser(db, userId, (trx) =>
          trx
            .deleteFrom("newsletter_subscriptions")
            .where("profile_id", "=", profile.id)
            .execute(),
        ),
      ).rejects.toThrow(/permission denied for table newsletter_subscriptions/)
    })
  })

  describe("Admin-only columns read through the API", () => {
    // The organisation's notes about a person live next to that person's own
    // data. Row-level policies hand a participant their own rows; only the
    // column grants keep these columns out of what PostgREST returns them.
    // The objective questions (WEB-70) are the person's own answers, but only
    // admins see them, and the person reads theirs through the server.
    const adminOnly = {
      profiles: [
        "flag",
        "flag_notes",
        "general_notes",
        "approved_to_attend",
        "places_attended",
        "non_monogamy_since",
        "non_monogamy_not_living",
      ],
      event_participants: [
        "admin_general_notes",
        "did_not_respond",
        "rules_visited_at",
      ],
    } as const
    const tables = Object.keys(adminOnly)

    const columnGrants = async (role: string) => {
      const { rows } = await sql<{
        table_name: keyof typeof adminOnly
        column_name: string
        granted: boolean
      }>`
        SELECT c.table_name, c.column_name,
               has_column_privilege(${role}, 'public.' || c.table_name, c.column_name, 'SELECT') AS granted
          FROM information_schema.columns c
         WHERE c.table_schema = 'public'
           AND c.table_name = ANY(${sql.val(tables)}::text[])
         ORDER BY c.table_name, c.column_name
      `.execute(db)
      return rows
    }

    it("should let authenticated read every column but the admin-only ones", async () => {
      const rows = await columnGrants("authenticated")

      const isAdminOnly = (row: (typeof rows)[number]) =>
        (adminOnly[row.table_name] as readonly string[]).includes(row.column_name)
      expect(rows.filter((row) => isAdminOnly(row) && row.granted)).toEqual([])
      expect(
        rows.filter((row) => !isAdminOnly(row) && !row.granted),
        "a column participants may read needs GRANT SELECT (column) TO authenticated in its migration",
      ).toEqual([])
    })

    it("should leave service_role reading every column, as the e2e helpers do", async () => {
      const rows = await columnGrants("service_role")

      expect(rows.length).toBeGreaterThan(0)
      expect(rows.filter((row) => !row.granted)).toEqual([])
    })

    it("should let anon read no column at all", async () => {
      const rows = await columnGrants("anon")

      expect(rows.length).toBeGreaterThan(0)
      expect(rows.filter((row) => row.granted)).toEqual([])
    })

    const createParticipant = async () => {
      const email = `web48-${Date.now()}-${Math.random()}@example.com`
      const userId = await createTestAuthUser(email, "test1234", tracker)
      const profile = await createTestProfile(tracker, db, {
        user_id: userId,
        email,
        full_name: "WEB-48 Participant",
        flag_notes: "Organisation only",
      })
      const event = await createTestEvent(tracker, db, {
        title: "WEB-48 Event",
        event_status: "Registration Open",
      })
      const registration = await createTestEventParticipant(tracker, db, {
        event_id: event.id,
        profile_id: profile.id,
        notes: "Written by the participant",
        admin_general_notes: "Organisation only",
      })

      return { userId, profile, registration }
    }

    it("should still let a participant read their own data", async () => {
      const { userId, profile, registration } = await createParticipant()

      const own = await runAsAuthenticatedUser(db, userId, async (trx) => ({
        profile: await trx
          .selectFrom("profiles")
          .select("full_name")
          .where("id", "=", profile.id)
          .execute(),
        registration: await trx
          .selectFrom("event_participants")
          .select("notes")
          .where("id", "=", registration.id)
          .execute(),
      }))

      expect(own).toEqual({
        profile: [{ full_name: "WEB-48 Participant" }],
        registration: [{ notes: "Written by the participant" }],
      })
    })

    it.each(adminOnly.profiles)(
      "should refuse a participant reading %s on their profile",
      async (column) => {
        const { userId, profile } = await createParticipant()

        await expect(
          runAsAuthenticatedUser(db, userId, (trx) =>
            trx
              .selectFrom("profiles")
              .select(column)
              .where("id", "=", profile.id)
              .execute(),
          ),
        ).rejects.toThrow(/permission denied for table profiles/)
      },
    )

    it("should refuse a participant reading admin_general_notes on their registration", async () => {
      const { userId, registration } = await createParticipant()

      await expect(
        runAsAuthenticatedUser(db, userId, (trx) =>
          trx
            .selectFrom("event_participants")
            .select("admin_general_notes")
            .where("id", "=", registration.id)
            .execute(),
        ),
      ).rejects.toThrow(/permission denied for table event_participants/)
    })
  })

  describe("search_path is pinned on every public function", () => {
    // Two separate failures hide behind the same advisor lint. A function with
    // no search_path at all resolves unqualified names against whatever the
    // caller set. A function that declares one and then runs
    // `SET search_path = public` in its body throws the declaration away on the
    // first statement, which reads as fixed in pg_proc.proconfig and is not.
    const publicFunctions = async () => {
      const { rows } = await sql<{
        signature: string
        has_fixed_search_path: boolean
        body_overrides_search_path: boolean
      }>`
        SELECT p.oid::regprocedure::text AS signature,
               EXISTS (
                 SELECT 1 FROM unnest(COALESCE(p.proconfig, '{}')) AS config
                 WHERE config LIKE 'search_path=%'
               ) AS has_fixed_search_path,
               p.prosrc ILIKE '%SET search_path%' AS body_overrides_search_path
        FROM pg_proc p
        INNER JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
        AND NOT EXISTS (
          SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e'
        )
        ORDER BY p.proname
      `.execute(db)

      expect(rows.length).toBeGreaterThan(0)
      return rows
    }

    it("should declare a fixed search_path on every function", async () => {
      const rows = await publicFunctions()

      const mutable = rows
        .filter((row) => !row.has_fixed_search_path)
        .map((row) => row.signature)

      expect(mutable).toEqual([])
    })

    it("should not override the declared search_path inside a body", async () => {
      const rows = await publicFunctions()

      const overriding = rows
        .filter((row) => row.body_overrides_search_path)
        .map((row) => row.signature)

      expect(overriding).toEqual([])
    })
  })

  describe("email_consents stays out of the API", () => {
    // Each row carries the token that opens someone's email preferences
    // without a login (WEB-53). Only the server reads it, through Kysely.
    it("should grant anon, authenticated and service_role nothing on it", async () => {
      const privileges = ["SELECT", "INSERT", "UPDATE", "DELETE", "TRUNCATE"]
      const { rows } = await sql<{ role: string; privilege: string; granted: boolean }>`
        SELECT r.role, p.privilege,
               CASE WHEN p.privilege IN ('SELECT', 'INSERT', 'UPDATE')
                 THEN has_any_column_privilege(r.role, 'public.email_consents', p.privilege)
                 ELSE has_table_privilege(r.role, 'public.email_consents', p.privilege)
               END AS granted
          FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)
         CROSS JOIN unnest(${sql.val(privileges)}::text[]) AS p(privilege)
      `.execute(db)

      expect(rows).toHaveLength(3 * privileges.length)
      expect(rows.filter((row) => row.granted)).toEqual([])
    })
  })

  describe.each([
    "likert_submissions",
    "likert_answers",
    "survey_submissions",
    "survey_answers",
  ])(
    "%s stays out of the API",
    (table) => {
      // Self-assessment and survey answers are personal (LGPD). Only the
      // server reads them, through Kysely, which checks who may.
      it("should grant anon, authenticated and service_role nothing on it", async () => {
        const privileges = ["SELECT", "INSERT", "UPDATE", "DELETE", "TRUNCATE"]
        const relation = `public.${table}`
        const { rows } = await sql<{ role: string; privilege: string; granted: boolean }>`
          SELECT r.role, p.privilege,
                 CASE WHEN p.privilege IN ('SELECT', 'INSERT', 'UPDATE')
                   THEN has_any_column_privilege(r.role, ${relation}, p.privilege)
                   ELSE has_table_privilege(r.role, ${relation}, p.privilege)
                 END AS granted
            FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)
           CROSS JOIN unnest(${sql.val(privileges)}::text[]) AS p(privilege)
        `.execute(db)

        expect(rows).toHaveLength(3 * privileges.length)
        expect(rows.filter((row) => row.granted)).toEqual([])
      })
    },
  )

  describe("Row level security coverage", () => {
    it("should have RLS enabled on every table in public", async () => {
      const { rows } = await sql<{ relname: string; relrowsecurity: boolean }>`
        SELECT c.relname, c.relrowsecurity
        FROM pg_class c
        INNER JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
        AND c.relkind IN ('r', 'p')
        -- The integration harness backs every table up for the length of a run
        -- (app/test/integration-global-setup.ts), so its copies are in pg_class
        -- while this test reads it.
        AND c.relname NOT LIKE '\_backup\_%'
        AND NOT EXISTS (
          SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'e'
        )
        ORDER BY c.relname
      `.execute(db)

      expect(rows.length).toBeGreaterThan(0)

      const withoutRls = rows
        .filter((row) => !row.relrowsecurity)
        .map((row) => row.relname)

      expect(withoutRls).toEqual([])
    })
  })

  describe("Default privileges on new objects in public", () => {
    // Supabase stops auto-granting the Data API roles on new objects in public
    // from October 30, 2026. Probing a freshly created table, sequence and
    // function proves that a migration here already gets nothing unless it
    // grants it explicitly.
    const rollback = new Error("rollback default privileges probe")

    it("should grant nothing to anon, authenticated or service_role", async () => {
      let privileges: Record<string, boolean> | undefined

      await db
        .transaction()
        .execute(async (trx) => {
          const { rows: roles } = await sql<{ current_user: string }>`
            SELECT current_user
          `.execute(trx)
          expect(roles[0]?.current_user).toBe("postgres")

          await sql`CREATE TABLE public.zz_default_acl_probe (id int)`.execute(trx)
          await sql`CREATE SEQUENCE public.zz_default_acl_probe_seq`.execute(trx)
          await sql`
            CREATE FUNCTION public.zz_default_acl_probe_fn() RETURNS int
            LANGUAGE sql SET search_path = '' AS 'SELECT 1'
          `.execute(trx)

          const { rows } = await sql<{ role: string; granted: boolean }>`
            SELECT r.role || ' ' || p.kind AS role, p.granted
            FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)
            CROSS JOIN LATERAL (VALUES
              ('table', has_table_privilege(r.role, 'public.zz_default_acl_probe',
                'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')),
              ('sequence', has_sequence_privilege(r.role, 'public.zz_default_acl_probe_seq',
                'USAGE, SELECT, UPDATE')),
              ('function', has_function_privilege(r.role, 'public.zz_default_acl_probe_fn()',
                'EXECUTE'))
            ) AS p(kind, granted)
          `.execute(trx)

          privileges = Object.fromEntries(rows.map((row) => [row.role, row.granted]))

          throw rollback
        })
        .catch((error: unknown) => {
          if (error !== rollback) throw error
        })

      expect(privileges).toEqual({
        "anon table": false,
        "anon sequence": false,
        "anon function": false,
        "authenticated table": false,
        "authenticated sequence": false,
        "authenticated function": false,
        "service_role table": false,
        "service_role sequence": false,
        "service_role function": false,
      })
    })
  })

  describe("Extension schema location", () => {
    it("should have pg_net extension in extensions schema", async () => {
      const { rows } = await sql<{ nspname: string }>`
        SELECT n.nspname
        FROM pg_extension e
        INNER JOIN pg_namespace n ON n.oid = e.extnamespace
        WHERE e.extname = 'pg_net'
      `.execute(db)

      const result = rows[0]
      expect(result).toBeDefined()
      expect(result?.nspname).toBe("extensions")
    })

    it("should have http extension in extensions schema", async () => {
      const { rows } = await sql<{ nspname: string }>`
        SELECT n.nspname
        FROM pg_extension e
        INNER JOIN pg_namespace n ON n.oid = e.extnamespace
        WHERE e.extname = 'http'
      `.execute(db)

      const result = rows[0]
      expect(result).toBeDefined()
      expect(result?.nspname).toBe("extensions")
    })
  })

  describe("Extensions unsupported on Postgres 17", () => {
    it("should not have pgjwt installed", async () => {
      const { rows } = await sql<{ extname: string }>`
        SELECT extname FROM pg_extension WHERE extname = 'pgjwt'
      `.execute(db)

      expect(rows).toEqual([])
    })
  })
})
