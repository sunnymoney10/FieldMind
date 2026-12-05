-- FieldMind accounts, devices and synced workspace.
-- Each rep sees only their own rows (row-level security on auth.uid()).
-- The workspace holds what the app already keeps on the phone: business names and addresses,
-- contact holds, the rep's visit log and public research. Never utility identifiers (docs/data-boundary.md).

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  display_name text check (char_length(display_name) <= 80),
  terms_version text check (char_length(terms_version) <= 20),
  privacy_version text check (char_length(privacy_version) <= 20),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.devices (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 60),
  platform text check (char_length(platform) <= 40),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  removed_at timestamptz
);
create index devices_user_idx on public.devices (user_id);

create table public.workspace_items (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('account', 'note', 'meta')),
  item_id text not null check (char_length(item_id) between 1 and 200),
  body jsonb,
  deleted boolean not null default false,
  device_id uuid,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, item_id),
  constraint body_size check (body is null or pg_column_size(body) < 250000),
  -- Data boundary: account, premise, meter, device and similar numbers are never stored.
  constraint no_utility_identifiers check (body is null or not jsonb_path_exists(body,
    '$.** ? (@.type() == "object").keyvalue() ? (@.key like_regex "^(acct|account[ _-]?(no|num|number|#)|utility[ _-]?account.*|premise[ _-]?(id|no|num|number|#)|meter[ _-]?(id|no|num|number|#)?|device[ _-]?(id|no|num|number|serial)|serial[ _-]?(no|num|number)?|esiid|service[ _-]?(id|point)|customer[ _-]?(no|num|number|id|#)|ssn|tax[ _-]?id|ein)$" flag "i")'))
);
create index workspace_items_pull_idx on public.workspace_items (user_id, updated_at);

-- The server clock decides updated_at, so devices with a wrong clock still sync in order.
create function public.fm_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger workspace_items_touch before insert or update on public.workspace_items for each row execute function public.fm_touch();
create trigger profiles_touch before insert or update on public.profiles for each row execute function public.fm_touch();

alter table public.profiles enable row level security;
alter table public.devices enable row level security;
alter table public.workspace_items enable row level security;

create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own devices" on public.devices for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own workspace" on public.workspace_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.profiles, public.devices, public.workspace_items from anon;

-- Delete my account: removes the sign-in and, by cascade, every synced row. Nothing is kept.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
