-- Demo of the post-event survey on the LOCAL database only (WEB-132/133/134).
-- Idempotent: running it again rebuilds the demo event from scratch.
--
--   pnpm demo:survey
--
-- It runs in the local Supabase container (supabase_db_positiv), which
-- `pnpm exec supabase start` names after project_id in supabase/config.toml.
--
-- Creates "Festa Demo Pesquisa", which ended one day ago, with 8 attendees
-- (user1..user8@example.com, the local seed accounts) and answers from 6 of
-- them, one question of each type (rating, likert, single, text, multiple).
-- The answers of user4 are marked to discuss. user7 and user8 attended but have
-- not answered, so either can answer live. Also switches the survey on, so participants may answer.

BEGIN;

DELETE FROM public.events WHERE id = '00000000-0000-4000-8000-000000000d3e';

INSERT INTO public.events (
  id, title, location, emoji, event_status, event_type,
  time_event_start, time_event_end, ticket_price, total_spots
) VALUES (
  '00000000-0000-4000-8000-000000000d3e', 'Festa Demo Pesquisa', 'São Paulo', '🎉',
  'Completed', 'regular',
  now() - interval '1 day 8 hours', now() - interval '1 day 2 hours', 100, 20
);

INSERT INTO public.event_participants (
  profile_id, event_id, is_user_applied, application_status, attendance_status,
  application_date, spot_type
)
SELECT p.id, '00000000-0000-4000-8000-000000000d3e', TRUE, 'finalised', 'attended',
       now() - interval '1 month', 'regular'
FROM public.profiles p
JOIN auth.users u ON u.id = p.user_id
WHERE u.email IN (
  'user1@example.com', 'user2@example.com', 'user3@example.com', 'user4@example.com',
  'user5@example.com', 'user6@example.com', 'user7@example.com', 'user8@example.com'
);

-- The accounts come from the local seeds; stop loudly if they are missing.
DO $$
BEGIN
  IF (SELECT count(*) FROM public.event_participants
       WHERE event_id = '00000000-0000-4000-8000-000000000d3e') < 8 THEN
    RAISE EXCEPTION 'user1..user8@example.com are not seeded: run supabase seeds first';
  END IF;
END $$;

-- Six people answered, at different times.
INSERT INTO public.survey_submissions (id, event_id, profile_id, submitted_at)
SELECT gen_random_uuid(), '00000000-0000-4000-8000-000000000d3e', p.id,
       now() - (s.hours_ago || ' hours')::interval
FROM (VALUES
  ('user1@example.com', 20), ('user2@example.com', 18), ('user3@example.com', 12),
  ('user4@example.com', 9), ('user5@example.com', 5), ('user6@example.com', 2)
) AS s (email, hours_ago)
JOIN auth.users u ON u.email = s.email
JOIN public.profiles p ON p.user_id = u.id;

INSERT INTO public.survey_answers (
  submission_id, position, question_key, question_text, answer_type,
  rating, choice_keys, choice_labels, text_answer, comment, discuss
)
SELECT sub.id, a.position, a.question_key, a.question_text, a.answer_type,
       a.rating, a.choice_keys, a.choice_labels, a.text_answer, a.comment, a.discuss
FROM (VALUES
  ('user1@example.com', 0, 5, 'Tudo muito bem organizado.', FALSE),
  ('user2@example.com', 0, 4, NULL, FALSE),
  ('user3@example.com', 0, 5, 'Melhor festa até agora!', FALSE),
  ('user4@example.com', 0, 2, 'A fila de entrada demorou demais.', TRUE),
  ('user5@example.com', 0, 4, NULL, FALSE),
  ('user6@example.com', 0, 3, 'Gostei, mas estava muito cheio.', FALSE)
) AS a0 (email, position, rating, comment, discuss)
JOIN auth.users u ON u.email = a0.email
JOIN public.profiles p ON p.user_id = u.id
JOIN public.survey_submissions sub
  ON sub.profile_id = p.id AND sub.event_id = '00000000-0000-4000-8000-000000000d3e'
CROSS JOIN LATERAL (VALUES (
  a0.position, 'festa', 'Como foi a festa no geral?', 'rating', a0.rating::smallint,
  NULL::text[], NULL::text[], NULL::text, a0.comment, a0.discuss
)) AS a (position, question_key, question_text, answer_type, rating,
         choice_keys, choice_labels, text_answer, comment, discuss);

INSERT INTO public.survey_answers (
  submission_id, position, question_key, question_text, answer_type,
  rating, choice_keys, choice_labels, text_answer, comment, discuss
)
SELECT sub.id, a.position, a.question_key, a.question_text, a.answer_type,
       a.rating, a.choice_keys, a.choice_labels, a.text_answer, a.comment, a.discuss
FROM (VALUES
  ('user1@example.com', 5, NULL),
  ('user2@example.com', 4, 'Os monitores estavam sempre por perto.'),
  ('user3@example.com', 5, NULL),
  ('user4@example.com', 1, 'Presenciei uma situação que me deixou desconfortável.'),
  ('user5@example.com', 4, NULL),
  ('user6@example.com', 5, NULL)
) AS l (email, rating, comment)
JOIN auth.users u ON u.email = l.email
JOIN public.profiles p ON p.user_id = u.id
JOIN public.survey_submissions sub
  ON sub.profile_id = p.id AND sub.event_id = '00000000-0000-4000-8000-000000000d3e'
CROSS JOIN LATERAL (VALUES (
  1, 'seguranca', 'Eu me senti seguro(a) durante a festa.', 'likert', l.rating::smallint,
  NULL::text[], NULL::text[], NULL::text, l.comment, l.rating <= 2
)) AS a (position, question_key, question_text, answer_type, rating,
         choice_keys, choice_labels, text_answer, comment, discuss);

INSERT INTO public.survey_answers (
  submission_id, position, question_key, question_text, answer_type,
  choice_keys, choice_labels, text_answer
)
SELECT sub.id, a.position, a.question_key, a.question_text, a.answer_type,
       a.choice_keys, a.choice_labels, a.text_answer
FROM (VALUES
  ('user1@example.com', 'musica', 'Música', NULL),
  ('user2@example.com', 'espaco', 'Espaço', 'Mais lugares pra sentar, por favor.'),
  ('user3@example.com', 'musica', 'Música', NULL),
  ('user4@example.com', 'bar', 'Bar', 'Mais opções sem álcool.'),
  ('user5@example.com', 'espaco', 'Espaço', NULL),
  ('user6@example.com', 'musica', 'Música', 'Repetir o DJ da última vez!')
) AS c (email, choice_key, choice_label, free_text)
JOIN auth.users u ON u.email = c.email
JOIN public.profiles p ON p.user_id = u.id
JOIN public.survey_submissions sub
  ON sub.profile_id = p.id AND sub.event_id = '00000000-0000-4000-8000-000000000d3e'
CROSS JOIN LATERAL (VALUES
  (2, 'melhor', 'O que mais gostou na festa?', 'single',
   ARRAY[c.choice_key], ARRAY[c.choice_label], NULL::text),
  (3, 'sugestao', 'Alguma sugestão para as próximas festas?', 'text',
   NULL::text[], NULL::text[], c.free_text)
) AS a (position, question_key, question_text, answer_type,
        choice_keys, choice_labels, text_answer)
WHERE a.answer_type = 'single' OR c.free_text IS NOT NULL;

-- Multiple choice, the fifth type: each person picks one or more options.
INSERT INTO public.survey_answers (
  submission_id, position, question_key, question_text, answer_type,
  choice_keys, choice_labels
)
SELECT sub.id, 4, 'atracoes', 'Quais espaços da festa você usou?', 'multiple',
       m.keys, m.labels
FROM (VALUES
  ('user1@example.com', ARRAY['pista', 'bar'], ARRAY['Pista', 'Bar']),
  ('user2@example.com', ARRAY['bar'], ARRAY['Bar']),
  ('user3@example.com', ARRAY['pista', 'lounge', 'bar'], ARRAY['Pista', 'Lounge', 'Bar']),
  ('user4@example.com', ARRAY['lounge'], ARRAY['Lounge']),
  ('user5@example.com', ARRAY['pista', 'lounge'], ARRAY['Pista', 'Lounge']),
  ('user6@example.com', ARRAY['pista'], ARRAY['Pista'])
) AS m (email, keys, labels)
JOIN auth.users u ON u.email = m.email
JOIN public.profiles p ON p.user_id = u.id
JOIN public.survey_submissions sub
  ON sub.profile_id = p.id AND sub.event_id = '00000000-0000-4000-8000-000000000d3e';

-- app_settings holds a single row.
UPDATE public.app_settings SET survey_enabled = true;

COMMIT;
