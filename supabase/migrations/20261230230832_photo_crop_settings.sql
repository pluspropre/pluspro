-- Non-destructive display metadata. NULL preserves the current centered cover.
-- Existing row policies and storage permissions are unchanged.
alter table public.projects
  add column before_crop jsonb,
  add constraint projects_before_crop_bounds check (
    before_crop is null or coalesce(jsonb_path_match(before_crop,
      'strict $.type() == "object" && $.x.type() == "number" && $.x >= 0 && $.x <= 100 && $.y.type() == "number" && $.y >= 0 && $.y <= 100 && $.zoom.type() == "number" && $.zoom >= 1 && $.zoom <= 3', '{}', true), false)
  ),
  add column after_crop jsonb,
  add constraint projects_after_crop_bounds check (
    after_crop is null or coalesce(jsonb_path_match(after_crop,
      'strict $.type() == "object" && $.x.type() == "number" && $.x >= 0 && $.x <= 100 && $.y.type() == "number" && $.y >= 0 && $.y <= 100 && $.zoom.type() == "number" && $.zoom >= 1 && $.zoom <= 3', '{}', true), false)
  );

alter table public.posts
  add column cover_crop jsonb,
  add constraint posts_cover_crop_bounds check (
    cover_crop is null or coalesce(jsonb_path_match(cover_crop,
      'strict $.type() == "object" && $.x.type() == "number" && $.x >= 0 && $.x <= 100 && $.y.type() == "number" && $.y >= 0 && $.y <= 100 && $.zoom.type() == "number" && $.zoom >= 1 && $.zoom <= 3', '{}', true), false)
  );

alter table public.post_images
  add column crop jsonb,
  add constraint post_images_crop_bounds check (
    crop is null or coalesce(jsonb_path_match(crop,
      'strict $.type() == "object" && $.x.type() == "number" && $.x >= 0 && $.x <= 100 && $.y.type() == "number" && $.y >= 0 && $.y <= 100 && $.zoom.type() == "number" && $.zoom >= 1 && $.zoom <= 3', '{}', true), false)
  );

