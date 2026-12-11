-- The post-event survey switch (WEB-131, epic WEB-17). The survey ships to
-- production in pieces with the switch off, so the partners can try it first.
-- Off: only admins receive a test survey. On: the survey goes to everyone
-- who attended. Starts off.

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS survey_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.app_settings.survey_enabled IS
'Whether the post-event survey goes to the people who attended an event. Off
sends it only to the admin who asks for a test.';
