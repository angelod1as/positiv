-- WEB-178: "did not respond" stops being an application status and becomes a
-- fact about the application, true or false in any status. The old status got
-- lost the moment the team moved an application to "finalised", so they wrote
-- it in the notes instead and lost count of who never answers.
--
-- Admin-only, like admin_general_notes: no column grant to authenticated, so
-- a participant reading their own row through the API never sees it.
--
-- The 21 applications still on 'no_response' are moved over by
-- scripts/web-178/did-not-respond-backfill.sql, run by hand after the deploy.
-- The enum value itself is dropped in a later migration, once no row uses it.

ALTER TABLE public.event_participants
  ADD COLUMN IF NOT EXISTS did_not_respond boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.event_participants.did_not_respond
IS 'The person stopped answering the team during this application. Independent of application_status. Admin-only.';
