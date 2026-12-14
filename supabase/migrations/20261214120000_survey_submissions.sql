-- WEB-132: the post-event survey's answers. One submission per person per
-- event, sent once and never edited, and one row per question answered. Each
-- answer keeps copies of the question and option texts the person saw, so
-- rewording or removing questions in Sanity never rewrites the past.
--
-- Who may answer is decided by the server (attended, within five days of the
-- event's end, survey switched on); the tables only hold what it saved.
--
-- Personal opinions tied to a person: deleting the profile deletes the
-- submissions and their answers. Reached only through Kysely, so the API roles
-- get no grants and RLS has no policies, as with the Likert answers.

CREATE TABLE IF NOT EXISTS public.survey_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, profile_id)
);

CREATE INDEX IF NOT EXISTS survey_submissions_profile_id_idx
  ON public.survey_submissions (profile_id);

ALTER TABLE public.survey_submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.survey_submissions FROM anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.survey_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL
    REFERENCES public.survey_submissions(id) ON DELETE CASCADE,
  position smallint NOT NULL CHECK (position >= 0),
  question_key text NOT NULL,
  question_text text NOT NULL,
  answer_type text NOT NULL
    CHECK (answer_type IN ('rating', 'likert', 'single', 'multiple', 'text')),
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  choice_keys text[],
  choice_labels text[],
  text_answer text,
  comment text,
  discuss boolean NOT NULL DEFAULT false,
  CHECK (
    rating IS NOT NULL OR choice_keys IS NOT NULL
    OR text_answer IS NOT NULL OR comment IS NOT NULL
  ),
  CONSTRAINT survey_answers_choice_labels_match CHECK (
    cardinality(choice_keys) IS NOT DISTINCT FROM cardinality(choice_labels)
  ),
  UNIQUE (submission_id, question_key),
  UNIQUE (submission_id, position)
);

COMMENT ON COLUMN public.survey_answers.question_text IS
  'Copy of the question as the person saw it when answering.';
COMMENT ON COLUMN public.survey_answers.rating IS
  'rating: 1 Muito ruim to 5 Excelente. likert: 1 Discordo totalmente to 5 Concordo totalmente.';
COMMENT ON COLUMN public.survey_answers.choice_labels IS
  'Copy of the labels of the options picked, as the person saw them, in the order of choice_keys.';
COMMENT ON COLUMN public.survey_answers.discuss IS
  'Marked by an admin so the partners remember to discuss this answer.';

ALTER TABLE public.survey_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.survey_answers FROM anon, authenticated, service_role;

-- A merged profile takes its survey submissions along, like its Likert ones;
-- otherwise deleting the source profile would delete them. The function is
-- the one from 20261201120000_merge_profiles.sql with that move added, and a
-- refusal when both profiles answered the same event's survey, which only
-- happens if a participation was removed after its answers were sent.

CREATE OR REPLACE FUNCTION public.merge_profiles(
  p_source uuid,
  p_target uuid,
  p_dry_run boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_source public.profiles;
  v_target public.profiles;
  v_merged public.profiles;
  v_report jsonb;
  v_backup jsonb;
  v_participant_ids uuid[];
  v_invite_ids uuid[];
  v_dropped_invites jsonb;
  v_likert_ids uuid[];
  v_survey_ids uuid[];
  v_payment_ids uuid[];
  v_settings_moved integer;
  v_source_subscription public.newsletter_subscriptions;
  v_source_consents public.email_consents;
  v_newsletter text := 'none';
  v_consents text := 'kept_target';
  v_removed_listmonk_id integer;
  v_filled text[];
BEGIN
  IF p_source = p_target THEN
    RAISE EXCEPTION 'merge_profiles: cannot merge a profile into itself';
  END IF;

  SELECT * INTO v_source FROM public.profiles WHERE id = p_source FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'merge_profiles: source profile % not found', p_source;
  END IF;

  SELECT * INTO v_target FROM public.profiles WHERE id = p_target FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'merge_profiles: target profile % not found', p_target;
  END IF;

  IF v_source.user_id IS NOT NULL THEN
    RAISE EXCEPTION 'merge_profiles: source profile % has a login', p_source;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.event_participants s
      JOIN public.event_participants t
        ON t.event_id = s.event_id AND t.profile_id = p_target
     WHERE s.profile_id = p_source
  ) THEN
    RAISE EXCEPTION 'merge_profiles: both profiles took part in the same event';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.survey_submissions s
      JOIN public.survey_submissions t
        ON t.event_id = s.event_id AND t.profile_id = p_target
     WHERE s.profile_id = p_source
  ) THEN
    RAISE EXCEPTION 'merge_profiles: both profiles answered the same event''s survey';
  END IF;

  SELECT * INTO v_source_subscription
    FROM public.newsletter_subscriptions WHERE profile_id = p_source;
  SELECT * INTO v_source_consents
    FROM public.email_consents WHERE profile_id = p_source;

  BEGIN
    WITH moved AS (
      UPDATE public.event_participants SET profile_id = p_target
       WHERE profile_id = p_source
      RETURNING id
    )
    SELECT coalesce(array_agg(id ORDER BY id), '{}') INTO v_participant_ids FROM moved;

    WITH dropped AS (
      DELETE FROM public.event_invites s
       WHERE s.profile_id = p_source
         AND EXISTS (
           SELECT 1 FROM public.event_invites t
            WHERE t.profile_id = p_target AND t.event_id = s.event_id
         )
      RETURNING s.*
    )
    SELECT coalesce(jsonb_agg(to_jsonb(dropped)), '[]') INTO v_dropped_invites FROM dropped;

    WITH moved AS (
      UPDATE public.event_invites SET profile_id = p_target
       WHERE profile_id = p_source
      RETURNING id
    )
    SELECT coalesce(array_agg(id ORDER BY id), '{}') INTO v_invite_ids FROM moved;

    WITH moved AS (
      UPDATE public.likert_submissions SET profile_id = p_target
       WHERE profile_id = p_source
      RETURNING id
    )
    SELECT coalesce(array_agg(id ORDER BY id), '{}') INTO v_likert_ids FROM moved;

    WITH moved AS (
      UPDATE public.survey_submissions SET profile_id = p_target
       WHERE profile_id = p_source
      RETURNING id
    )
    SELECT coalesce(array_agg(id ORDER BY id), '{}') INTO v_survey_ids FROM moved;

    WITH moved AS (
      UPDATE public.payments SET created_by = p_target
       WHERE created_by = p_source
      RETURNING id
    )
    SELECT coalesce(array_agg(id ORDER BY id), '{}') INTO v_payment_ids FROM moved;

    UPDATE public.app_settings SET updated_by = p_target
     WHERE updated_by = p_source;
    GET DIAGNOSTICS v_settings_moved = ROW_COUNT;

    IF EXISTS (SELECT 1 FROM public.newsletter_subscriptions WHERE profile_id = p_target) THEN
      IF v_source_subscription.id IS NOT NULL THEN
        v_newsletter := 'kept_target';
        v_removed_listmonk_id := v_source_subscription.listmonk_subscriber_id;
      END IF;
    ELSIF v_source_subscription.id IS NOT NULL THEN
      UPDATE public.newsletter_subscriptions SET profile_id = p_target
       WHERE profile_id = p_source;
      v_newsletter := 'moved';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.email_consents WHERE profile_id = p_target)
       AND v_source_consents.profile_id IS NOT NULL THEN
      UPDATE public.email_consents SET profile_id = p_target
       WHERE profile_id = p_source;
      v_consents := 'moved';
    END IF;

    -- The source goes first: cpf, e-mail and the provider customer are unique,
    -- so the target can only take them over once the source no longer holds them.
    DELETE FROM public.profiles WHERE id = p_source;

    UPDATE public.profiles t SET
      full_name = CASE WHEN coalesce(t.full_name, '') = '' AND coalesce(v_source.full_name, '') <> '' THEN v_source.full_name ELSE t.full_name END,
      social_name = CASE WHEN coalesce(t.social_name, '') = '' AND coalesce(v_source.social_name, '') <> '' THEN v_source.social_name ELSE t.social_name END,
      rg = CASE WHEN coalesce(t.rg, '') = '' AND coalesce(v_source.rg, '') <> '' THEN v_source.rg ELSE t.rg END,
      rg_issuer = CASE WHEN coalesce(t.rg_issuer, '') = '' AND coalesce(v_source.rg_issuer, '') <> '' THEN v_source.rg_issuer ELSE t.rg_issuer END,
      cpf = CASE WHEN coalesce(t.cpf, '') = '' AND coalesce(v_source.cpf, '') <> '' THEN v_source.cpf ELSE t.cpf END,
      where_lives = CASE WHEN coalesce(t.where_lives, '') = '' AND coalesce(v_source.where_lives, '') <> '' THEN v_source.where_lives ELSE t.where_lives END,
      how_came_to_us = CASE WHEN coalesce(t.how_came_to_us, '') = '' AND coalesce(v_source.how_came_to_us, '') <> '' THEN v_source.how_came_to_us ELSE t.how_came_to_us END,
      provider_customer_id = CASE WHEN coalesce(t.provider_customer_id, '') = '' AND coalesce(v_source.provider_customer_id, '') <> '' THEN v_source.provider_customer_id ELSE t.provider_customer_id END,
      flag_notes = CASE WHEN coalesce(t.flag_notes, '') = '' AND coalesce(v_source.flag_notes, '') <> '' THEN v_source.flag_notes ELSE t.flag_notes END,
      general_notes = CASE WHEN coalesce(t.general_notes, '') = '' AND coalesce(v_source.general_notes, '') <> '' THEN v_source.general_notes ELSE t.general_notes END,
      pronouns = CASE WHEN coalesce(cardinality(t.pronouns), 0) = 0 AND coalesce(cardinality(v_source.pronouns), 0) > 0 THEN v_source.pronouns ELSE t.pronouns END,
      gender = CASE WHEN coalesce(cardinality(t.gender), 0) = 0 AND coalesce(cardinality(v_source.gender), 0) > 0 THEN v_source.gender ELSE t.gender END,
      orientation = CASE WHEN coalesce(cardinality(t.orientation), 0) = 0 AND coalesce(cardinality(v_source.orientation), 0) > 0 THEN v_source.orientation ELSE t.orientation END,
      race_color = CASE WHEN coalesce(cardinality(t.race_color), 0) = 0 AND coalesce(cardinality(v_source.race_color), 0) > 0 THEN v_source.race_color ELSE t.race_color END,
      places_attended = CASE WHEN coalesce(cardinality(t.places_attended), 0) = 0 AND coalesce(cardinality(v_source.places_attended), 0) > 0 THEN v_source.places_attended ELSE t.places_attended END,
      phone = coalesce(t.phone, v_source.phone),
      date_of_birth = coalesce(t.date_of_birth, v_source.date_of_birth),
      non_monogamy_since = coalesce(t.non_monogamy_since, v_source.non_monogamy_since),
      is_veteran = CASE WHEN coalesce(t.is_veteran, false) OR coalesce(v_source.is_veteran, false) THEN true ELSE t.is_veteran END,
      became_veteran_date = least(t.became_veteran_date, v_source.became_veteran_date)
     WHERE t.id = p_target
    RETURNING * INTO v_merged;

    SELECT coalesce(array_agg(key ORDER BY key), '{}') INTO v_filled
      FROM jsonb_each(to_jsonb(v_merged)) AS merged(key, value)
     WHERE value IS DISTINCT FROM to_jsonb(v_target) -> key;

    v_report := jsonb_build_object(
      'source_profile_id', p_source,
      'target_profile_id', p_target,
      'dry_run', p_dry_run,
      'moved', jsonb_build_object(
        'event_participants', cardinality(v_participant_ids),
        'event_invites', cardinality(v_invite_ids),
        'event_invites_dropped', jsonb_array_length(v_dropped_invites),
        'likert_submissions', cardinality(v_likert_ids),
        'survey_submissions', cardinality(v_survey_ids),
        'payments_created_by', cardinality(v_payment_ids),
        'app_settings_updated_by', v_settings_moved,
        'newsletter_subscription', v_newsletter,
        'email_consents', v_consents
      ),
      'filled_fields', to_jsonb(v_filled),
      'removed_listmonk_subscriber_id', v_removed_listmonk_id
    );

    v_backup := jsonb_build_object(
      'source_profile', to_jsonb(v_source),
      'target_profile', to_jsonb(v_target),
      'event_participant_ids', to_jsonb(v_participant_ids),
      'event_invite_ids', to_jsonb(v_invite_ids),
      'dropped_event_invites', v_dropped_invites,
      'likert_submission_ids', to_jsonb(v_likert_ids),
      'survey_submission_ids', to_jsonb(v_survey_ids),
      'payment_ids_created_by', to_jsonb(v_payment_ids),
      'source_newsletter_subscription', CASE WHEN v_source_subscription.id IS NULL THEN NULL ELSE to_jsonb(v_source_subscription) END,
      'source_email_consents', CASE WHEN v_source_consents.profile_id IS NULL THEN NULL ELSE to_jsonb(v_source_consents) END
    );

    IF p_dry_run THEN
      RAISE EXCEPTION USING ERRCODE = 'PMDRY', MESSAGE = 'merge_profiles dry run';
    END IF;

    INSERT INTO public.profile_merges (source_profile_id, target_profile_id, report, backup)
    VALUES (p_source, p_target, v_report, v_backup);
  EXCEPTION
    WHEN SQLSTATE 'PMDRY' THEN
      NULL;
  END;

  RETURN v_report;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.merge_profiles(uuid, uuid, boolean)
  FROM PUBLIC, anon, authenticated, service_role;
