alter table public.profiles
  add column if not exists business_logo_url text;

comment on column public.profiles.business_logo_url is
  'Public URL for business logo used in Pro white-label notification emails and branding.';
