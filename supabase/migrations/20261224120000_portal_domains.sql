-- Portal domains: supports both *.mably.io subdomains (all plans) and
-- Pro-only custom domains (Phase 2) through one shared host-resolution table.

create table if not exists public.portal_domains (
  id uuid primary key default gen_random_uuid(),
  freelancer_id uuid not null references public.profiles(id) on delete cascade,
  hostname text not null unique,
  domain_type text not null check (domain_type in ('subdomain', 'custom')),
  subdomain_slug text unique,
  status text not null default 'active' check (status in ('pending', 'active', 'failed')),
  is_primary boolean not null default false,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint portal_domains_hostname_lower check (hostname = lower(hostname)),
  constraint portal_domains_subdomain_slug_lower check (
    subdomain_slug is null or subdomain_slug = lower(subdomain_slug)
  )
);

create unique index if not exists portal_domains_one_subdomain_per_freelancer
  on public.portal_domains (freelancer_id)
  where domain_type = 'subdomain';

create index if not exists portal_domains_freelancer_id_idx
  on public.portal_domains (freelancer_id);

alter table public.portal_domains enable row level security;

drop policy if exists "Freelancers can view own portal domains" on public.portal_domains;
create policy "Freelancers can view own portal domains"
  on public.portal_domains for select
  using (auth.uid() = freelancer_id);

drop policy if exists "Freelancers can insert own portal domains" on public.portal_domains;
create policy "Freelancers can insert own portal domains"
  on public.portal_domains for insert
  with check (auth.uid() = freelancer_id);

drop policy if exists "Freelancers can update own portal domains" on public.portal_domains;
create policy "Freelancers can update own portal domains"
  on public.portal_domains for update
  using (auth.uid() = freelancer_id)
  with check (auth.uid() = freelancer_id);

drop policy if exists "Freelancers can delete own portal domains" on public.portal_domains;
create policy "Freelancers can delete own portal domains"
  on public.portal_domains for delete
  using (auth.uid() = freelancer_id);

-- Auto-backfill subdomains for all existing freelancer profiles
do $$
declare
  rec record;
  raw_source text;
  base_slug text;
  candidate text;
  suffix int;
  reserved text[] := array[
    'app', 'www', 'reply', 'api', 'mail', 'admin', 'blog', 'docs', 'help',
    'support', 'status', 'billing', 'auth', 'login', 'signup', 'portal',
    'mably', 'static', 'assets', 'cdn', 'dev', 'staging', 'test', 'demo',
    'beta', 'dashboard', 'settings', 'projects', 'clients', 'messages'
  ];
begin
  for rec in
    select p.id, p.business_name, p.full_name, p.email
    from public.profiles p
    where coalesce(p.role, 'freelancer') = 'freelancer'
      and not exists (
        select 1 from public.portal_domains pd
        where pd.freelancer_id = p.id and pd.domain_type = 'subdomain'
      )
    order by p.created_at asc nulls last, p.id asc
  loop
    raw_source := coalesce(
      nullif(trim(rec.business_name), ''),
      nullif(trim(rec.full_name), ''),
      nullif(split_part(coalesce(rec.email, ''), '@', 1), ''),
      'studio'
    );

    base_slug := lower(raw_source);
    base_slug := regexp_replace(base_slug, '[^a-z0-9]+', '-', 'g');
    base_slug := regexp_replace(base_slug, '^-+|-+$', '', 'g');
    base_slug := left(base_slug, 28);
    base_slug := regexp_replace(base_slug, '-+$', '', 'g');

    if length(base_slug) < 3 or base_slug = any(reserved) then
      base_slug := 'studio-' || left(replace(rec.id::text, '-', ''), 6);
    end if;

    candidate := base_slug;
    suffix := 2;
    while exists (
      select 1 from public.portal_domains
      where subdomain_slug = candidate or hostname = candidate || '.mably.io'
    ) or candidate = any(reserved) loop
      candidate := left(base_slug, 24) || '-' || suffix::text;
      suffix := suffix + 1;
    end loop;

    insert into public.portal_domains (
      freelancer_id,
      hostname,
      domain_type,
      subdomain_slug,
      status,
      is_primary,
      verified_at
    ) values (
      rec.id,
      candidate || '.mably.io',
      'subdomain',
      candidate,
      'active',
      true,
      now()
    );
  end loop;
end $$;
