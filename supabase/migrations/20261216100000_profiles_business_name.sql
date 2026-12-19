alter table public.profiles
  add column if not exists business_name text;

comment on column public.profiles.business_name is
  'Optional business / studio name for branding; preferred as freelancer_display_name on portals when set.';
