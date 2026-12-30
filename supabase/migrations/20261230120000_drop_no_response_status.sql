-- WEB-178: no_response stopped being a status (did_not_respond replaced it in
-- 20261229180000) and the production backfill moved every row off it on
-- 2026-12-30. Postgres cannot drop an enum value, so the type is recreated
-- without it.
--
-- Only event_participants.application_status (its default and one btree
-- index) uses the type: no function, view or policy does. The rewrite keeps
-- the column's grants and rebuilds the index. If a row still held
-- no_response, the cast below fails and the migration stops untouched.

ALTER TYPE public.application_status_enum RENAME TO application_status_enum_old;

CREATE TYPE public.application_status_enum AS ENUM (
  'pending',
  'talking',
  'sent_payment_data',
  'paid',
  'sent_rules',
  'think_better',
  'finalised'
);

ALTER TABLE public.event_participants
  ALTER COLUMN application_status DROP DEFAULT,
  ALTER COLUMN application_status TYPE public.application_status_enum
    USING application_status::text::public.application_status_enum,
  ALTER COLUMN application_status SET DEFAULT 'pending';

DROP TYPE public.application_status_enum_old;
