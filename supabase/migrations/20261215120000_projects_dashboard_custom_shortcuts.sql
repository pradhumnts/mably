-- Freelancer-defined custom shortcut pills on the portal dashboard
alter table public.projects
  add column if not exists dashboard_custom_shortcuts jsonb not null default '[]'::jsonb;

alter table public.projects
  drop constraint if exists projects_dashboard_custom_shortcuts_is_array;

alter table public.projects
  add constraint projects_dashboard_custom_shortcuts_is_array
  check (jsonb_typeof(dashboard_custom_shortcuts) = 'array');

comment on column public.projects.dashboard_custom_shortcuts is
  'Array of {id,label,href} custom menu buttons shown on the portal dashboard.';
