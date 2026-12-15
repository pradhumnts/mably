-- Expo / native push tokens (one row per device token).

create table if not exists public.mobile_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_push_token text not null,
  platform text not null check (platform in ('ios', 'android')),
  device_name text,
  app_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint mobile_push_tokens_token_unique unique (expo_push_token)
);

create index if not exists mobile_push_tokens_user_id_idx
  on public.mobile_push_tokens (user_id);

drop trigger if exists mobile_push_tokens_set_updated_at on public.mobile_push_tokens;
create trigger mobile_push_tokens_set_updated_at
  before update on public.mobile_push_tokens
  for each row execute function public.set_profiles_updated_at();

alter table public.mobile_push_tokens enable row level security;

drop policy if exists "mobile_push_tokens_select_own" on public.mobile_push_tokens;
create policy "mobile_push_tokens_select_own"
  on public.mobile_push_tokens for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "mobile_push_tokens_insert_own" on public.mobile_push_tokens;
create policy "mobile_push_tokens_insert_own"
  on public.mobile_push_tokens for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "mobile_push_tokens_update_own" on public.mobile_push_tokens;
create policy "mobile_push_tokens_update_own"
  on public.mobile_push_tokens for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "mobile_push_tokens_delete_own" on public.mobile_push_tokens;
create policy "mobile_push_tokens_delete_own"
  on public.mobile_push_tokens for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.mobile_push_tokens to authenticated;

-- Reassign a token that belonged to another account (device shared / re-login).
create or replace function public.register_mobile_push_token(
  p_expo_push_token text,
  p_platform text,
  p_device_name text default null,
  p_app_version text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_platform text := lower(trim(coalesce(p_platform, '')));
  v_token text := trim(coalesce(p_expo_push_token, ''));
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if v_token = '' then
    raise exception 'Missing push token';
  end if;
  if v_platform not in ('ios', 'android') then
    raise exception 'Invalid platform';
  end if;

  insert into public.mobile_push_tokens as t (
    user_id,
    expo_push_token,
    platform,
    device_name,
    app_version,
    last_seen_at
  )
  values (
    v_uid,
    v_token,
    v_platform,
    nullif(trim(coalesce(p_device_name, '')), ''),
    nullif(trim(coalesce(p_app_version, '')), ''),
    now()
  )
  on conflict (expo_push_token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        device_name = excluded.device_name,
        app_version = excluded.app_version,
        last_seen_at = now(),
        updated_at = now()
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.register_mobile_push_token(text, text, text, text) from public;
grant execute on function public.register_mobile_push_token(text, text, text, text) to authenticated;
