-- WEB-178 backfill. Run once in production, by hand, AFTER the deploy that
-- adds event_participants.did_not_respond. Safe to run again: a second run
-- finds nothing left to change.
--
-- One statement, so it all happens or none of it does:
-- 1. every application still on the old 'no_response' status becomes
--    'finalised' with did_not_respond ticked (there is no status history to
--    restore anything finer);
-- 2. every 'finalised' application whose admin notes say "não respondeu",
--    "sem resposta" or "sem retorno" (any case, with or without accents) gets
--    did_not_respond ticked too. "não respondeu direito" (answered, but
--    badly) is not silence and is left alone.
--
-- The audit of 2026-12-29 found 21 rows for (1) and 2 for (2).

UPDATE public.event_participants
   SET application_status = 'finalised',
       did_not_respond = true
 WHERE (application_status = 'no_response')
    OR (
      application_status = 'finalised'
      AND did_not_respond = false
      AND extensions.unaccent(lower(coalesce(admin_general_notes, '')))
          ~ '(nao respondeu(?! direito)|sem resposta|sem retorno)'
    );
