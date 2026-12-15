-- Persistent per-project message shown on the portal homepage
alter table public.projects
  add column if not exists homepage_message text;

comment on column public.projects.homepage_message is
  'Optional custom message/instructions shown on the project portal homepage (distinct from first-open welcome_message).';
