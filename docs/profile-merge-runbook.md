# Profile merge runbook

The same person sometimes ends up with two profiles. Usually an older one was
created without a login, and a newer one belongs to the account the person
signs in with. `public.merge_profiles` folds the old profile (the *source*)
into the one the person uses (the *target*). It was added for WEB-98.

## What it does

All of it runs in one transaction:

- It moves the source's participations to the target. Their payments go with
  them. It also moves invites, Likert and survey submissions, and the payments and
  settings the source registered (`created_by`, `updated_by`).
- It drops a source invite to an event the target is already invited to.
- On profile fields, the target wins. The source only fills fields that are
  empty on the target. The exception is the veteran date: the earliest one is
  kept, because it is the true one.
- If the target has a newsletter subscription and consents, they stay, and
  the source's go away. If the target has none, the source's move over.
- It deletes the source profile.
- It writes the report and a backup of every row it touched to
  `public.profile_merges`.

It refuses, and changes nothing, in these cases:

- the source has a login (`user_id`);
- both profiles took part in the same event;
- the two ids are the same profile.

Only the database owner can run it. No API role can execute the function or
read `profile_merges`.

## Running it

The ids are the ones in `/admin/perfis/<id>`, which are `profiles.id`
and not `user_id`. Run the SQL in the Supabase SQL editor for production, or
through the production Supabase MCP.

1. Dry run. It does the whole merge, returns the report and rolls back:

   ```sql
   SELECT public.merge_profiles('<source id>', '<target id>', true);
   ```

2. Read the report: how many rows `moved` counts, which `filled_fields` the
   source fills, and `removed_listmonk_subscriber_id`.

3. Real run:

   ```sql
   SELECT public.merge_profiles('<source id>', '<target id>', false);
   ```

4. Listmonk. A source subscriber the merge left behind still exists in
   Listmonk under the old e-mail. If the report has a
   `removed_listmonk_subscriber_id`, delete that subscriber: in the Listmonk
   admin, open Subscribers and search for `subscribers.id = <id>`.

## Undoing a merge

The backup lives in `profile_merges.backup`:

- `source_profile` and `target_profile` hold both profiles as they were;
- the `*_ids` arrays list the rows that moved;
- `dropped_event_invites` holds the invites that were deleted;
- `source_newsletter_subscription` and `source_email_consents` hold the
  source's rows that went away.

Run the steps in one transaction, with `:merge` set to the
`profile_merges.id`. Recreate the Listmonk subscriber by hand if you deleted
it.

```sql
BEGIN;

-- 1. The target goes back to its own fields, which frees cpf and the provider customer.
UPDATE public.profiles p
   SET (full_name, social_name, rg, rg_issuer, cpf, where_lives, how_came_to_us,
        provider_customer_id, flag_notes, general_notes, pronouns, gender,
        orientation, race_color, places_attended, phone, date_of_birth,
        non_monogamy_since, is_veteran, became_veteran_date)
     = (b.full_name, b.social_name, b.rg, b.rg_issuer, b.cpf, b.where_lives,
        b.how_came_to_us, b.provider_customer_id, b.flag_notes, b.general_notes,
        b.pronouns, b.gender, b.orientation, b.race_color, b.places_attended,
        b.phone, b.date_of_birth, b.non_monogamy_since, b.is_veteran,
        b.became_veteran_date)
  FROM public.profile_merges m,
       jsonb_populate_record(NULL::public.profiles, m.backup -> 'target_profile') b
 WHERE m.id = :'merge' AND p.id = m.target_profile_id;

-- 2. The source comes back. Its insert trigger creates fresh consents, which
--    the backup then replaces.
INSERT INTO public.profiles
SELECT b.* FROM public.profile_merges m,
       jsonb_populate_record(NULL::public.profiles, m.backup -> 'source_profile') b
 WHERE m.id = :'merge';

DELETE FROM public.email_consents c USING public.profile_merges m
 WHERE m.id = :'merge' AND c.profile_id = m.source_profile_id
   AND m.backup -> 'source_email_consents' <> 'null';
INSERT INTO public.email_consents
SELECT b.* FROM public.profile_merges m,
       jsonb_populate_record(NULL::public.email_consents, m.backup -> 'source_email_consents') b
 WHERE m.id = :'merge' AND m.report -> 'moved' ->> 'email_consents' = 'kept_target'
   AND m.backup -> 'source_email_consents' <> 'null';
UPDATE public.email_consents c SET profile_id = m.source_profile_id
  FROM public.profile_merges m
 WHERE m.id = :'merge' AND m.report -> 'moved' ->> 'email_consents' = 'moved'
   AND c.profile_id = m.target_profile_id;

-- 3. The newsletter subscription.
INSERT INTO public.newsletter_subscriptions
SELECT b.* FROM public.profile_merges m,
       jsonb_populate_record(NULL::public.newsletter_subscriptions, m.backup -> 'source_newsletter_subscription') b
 WHERE m.id = :'merge' AND m.report -> 'moved' ->> 'newsletter_subscription' = 'kept_target';
UPDATE public.newsletter_subscriptions s SET profile_id = m.source_profile_id
  FROM public.profile_merges m
 WHERE m.id = :'merge' AND m.report -> 'moved' ->> 'newsletter_subscription' = 'moved'
   AND s.profile_id = m.target_profile_id;

-- 4. The rows that moved go back, and the dropped invites return.
UPDATE public.event_participants SET profile_id = m.source_profile_id
  FROM public.profile_merges m
 WHERE m.id = :'merge'
   AND event_participants.id IN (SELECT jsonb_array_elements_text(m.backup -> 'event_participant_ids')::uuid);
UPDATE public.event_invites SET profile_id = m.source_profile_id
  FROM public.profile_merges m
 WHERE m.id = :'merge'
   AND event_invites.id IN (SELECT jsonb_array_elements_text(m.backup -> 'event_invite_ids')::uuid);
INSERT INTO public.event_invites
SELECT b.* FROM public.profile_merges m,
       jsonb_populate_recordset(NULL::public.event_invites, m.backup -> 'dropped_event_invites') b
 WHERE m.id = :'merge';
UPDATE public.likert_submissions SET profile_id = m.source_profile_id
  FROM public.profile_merges m
 WHERE m.id = :'merge'
   AND likert_submissions.id IN (SELECT jsonb_array_elements_text(m.backup -> 'likert_submission_ids')::uuid);
UPDATE public.survey_submissions SET profile_id = m.source_profile_id
  FROM public.profile_merges m
 WHERE m.id = :'merge'
   AND survey_submissions.id IN (SELECT jsonb_array_elements_text(coalesce(m.backup -> 'survey_submission_ids', '[]'))::uuid);
UPDATE public.payments SET created_by = m.source_profile_id
  FROM public.profile_merges m
 WHERE m.id = :'merge'
   AND payments.id IN (SELECT jsonb_array_elements_text(m.backup -> 'payment_ids_created_by')::uuid);

DELETE FROM public.profile_merges WHERE id = :'merge';

COMMIT;
```

`app_settings.updated_by` does not go back. It only records who last changed
the settings.
