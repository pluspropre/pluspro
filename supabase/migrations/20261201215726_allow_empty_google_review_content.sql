-- Allow legitimate Google star-only reviews while preserving non-empty text for other sources.
alter table public.reviews drop constraint if exists reviews_content_check;
alter table public.reviews add constraint reviews_content_check
  check (char_length(content) <= 3000 and (char_length(content) >= 1 or source = 'google'));
