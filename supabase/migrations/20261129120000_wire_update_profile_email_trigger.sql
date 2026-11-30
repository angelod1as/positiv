-- WEB-89: a login email change reaches the profile.
--
-- update_profile_email existed but no trigger called it, and it matched
-- profiles.id against auth.users.id. A profile points at its login through
-- user_id; its own id is unrelated. Match on user_id and fire it only when the
-- email actually changes. The daily newsletter reconciliation then carries the
-- new address to the same Listmonk subscriber by ID.
--
-- CREATE OR REPLACE keeps the function's grants.

CREATE OR REPLACE FUNCTION public.update_profile_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.profiles
  SET email = NEW.email
  WHERE user_id = NEW.id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_email_updated ON auth.users;

CREATE TRIGGER on_auth_user_email_updated
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW
  WHEN (OLD.email IS DISTINCT FROM NEW.email AND NEW.email IS NOT NULL)
  EXECUTE FUNCTION public.update_profile_email();
