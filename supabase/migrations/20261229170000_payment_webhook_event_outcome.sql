-- What each delivered webhook did to its payment: "applied", or why not
-- ("stale_charge", "already_paid", "paid_on_closed_payment", ...). The HTTP
-- answer said it only to the provider; kept here, a payment's history can be
-- read back from the inbox (WEB-176).
ALTER TABLE public.payment_webhook_events
  ADD COLUMN IF NOT EXISTS outcome text;

COMMENT ON COLUMN public.payment_webhook_events.outcome IS
'What the event did once processed: "applied", or the reason it changed nothing. Null until processed, and on rows from before WEB-176.';
