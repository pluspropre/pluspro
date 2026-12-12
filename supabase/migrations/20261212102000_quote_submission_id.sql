-- Existing leads have no browser submission identifier.
alter table public.quote_requests
  add column submission_id uuid unique;
