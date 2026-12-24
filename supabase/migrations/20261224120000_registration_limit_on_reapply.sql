-- WEB-167: the limit only looked at new rows. Someone who cancels and applies
-- again (or is added directly over an old row) UPDATEs the existing
-- participant row instead of inserting one, so the AFTER INSERT trigger never
-- ran and the event stayed open past the limit until the next brand-new
-- application. The trigger now also runs when is_user_applied turns true.

CREATE TRIGGER trigger_close_registrations_at_limit_on_reapply
AFTER UPDATE OF is_user_applied ON public.event_participants
FOR EACH ROW
WHEN (NEW.is_user_applied = TRUE AND OLD.is_user_applied IS DISTINCT FROM TRUE)
EXECUTE FUNCTION public.close_registrations_at_limit();

COMMENT ON TRIGGER trigger_close_registrations_at_limit_on_reapply ON public.event_participants
IS 'Closes event registrations at the limit when a cancelled application is made again (is_user_applied goes from false to true on an existing row).';
