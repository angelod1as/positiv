-- WEB-179: when a participant first opened the Rules from their party's rules
-- link. The team pastes that link in each party's WhatsApp group and could not
-- tell who read it. Kept here, not in Umami: personal data stays out of
-- analytics (ADR 20261027).
--
-- Admin-only, like did_not_respond: no column grant to authenticated, so a
-- participant reading their own row through the API never sees it. Only the
-- server writes it; participants have no write grant on event_participants.

ALTER TABLE public.event_participants
  ADD COLUMN IF NOT EXISTS rules_visited_at timestamptz;

COMMENT ON COLUMN public.event_participants.rules_visited_at
IS 'First time the participant opened the Rules through this party''s rules link. Null until then. Admin-only.';
