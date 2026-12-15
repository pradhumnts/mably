-- Portal preference: show floating chat widget on project portal pages
alter table public.projects
  add column if not exists floating_chat_enabled boolean not null default true;

comment on column public.projects.floating_chat_enabled is
  'When true, the floating chat FAB is shown on portal pages (full-page Messages remains available).';
