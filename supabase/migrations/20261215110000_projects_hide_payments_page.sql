-- Portal preference: hide Payments nav/page for this project
alter table public.projects
  add column if not exists hide_payments_page boolean not null default false;

comment on column public.projects.hide_payments_page is
  'When true, Payments is hidden from the portal sidebar and payments route redirects away.';
