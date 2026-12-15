-- =====================================================================
-- Tier list platform: database schema
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- Profiles: one row per auth user, holds the public username
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (char_length(username) between 3 and 30),
  constraint profiles_username_format check (username ~ '^[A-Za-z0-9_]{3,30}$'),
  -- true for Google/Discord sign-ups until they pick a username on /welcome
  needs_username boolean not null default false,
  -- path in the "avatars" storage bucket; always inside the user's own folder
  avatar_path text check (avatar_path is null or avatar_path like id::text || '/%'),
  created_at timestamptz not null default now()
);

-- Create a profile automatically when someone signs up.
-- The username is passed in the sign-up call as user metadata. Google/Discord sign-ups
-- don't have one, so they get a placeholder and pick a real one on /welcome.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  wanted text := new.raw_user_meta_data ->> 'username';
  ok boolean := coalesce(wanted ~ '^[A-Za-z0-9_]{3,30}$', false);
begin
  insert into public.profiles (id, username, needs_username)
  values (
    new.id,
    case when ok then wanted else 'user_' || substr(new.id::text, 1, 8) end,
    not ok
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep the "Display name" in Supabase's Authentication -> Users list in step with the
-- site's username (it reads user_metadata.display_name). Runs whenever a username is set or
-- changed, from any place: signup, /welcome, settings or the dashboard.
-- Skipped while a Google/Discord account still has its placeholder username, so the name
-- from Google/Discord stays until they pick a real one.
create or replace function public.sync_display_name()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  update auth.users
  set raw_user_meta_data =
    coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('display_name', new.username)
  where id = new.id
    and raw_user_meta_data ->> 'display_name' is distinct from new.username;
  return new;
end;
$$;

drop trigger if exists on_profile_username_set on public.profiles;
create trigger on_profile_username_set
  after insert or update of username, needs_username on public.profiles
  for each row
  when (not new.needs_username)
  execute function public.sync_display_name();

-- The dashboard prefers the "name" field that Google/Discord write (and rewrite on every login)
-- over display_name. This keeps name and full_name equal to display_name (the site username)
-- for everyone who has one, including right after a Google/Discord login. Their real
-- Google/Discord name is still kept in auth.identities (identity_data).
-- Accounts without a display_name yet (still picking a username on /welcome) are untouched,
-- so /welcome can still suggest a username from their Google/Discord name.
create or replace function public.keep_dashboard_name()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  dn text := new.raw_user_meta_data ->> 'display_name';
begin
  if dn is not null and (
    new.raw_user_meta_data ->> 'name' is distinct from dn
    or new.raw_user_meta_data ->> 'full_name' is distinct from dn
  ) then
    new.raw_user_meta_data :=
      new.raw_user_meta_data || jsonb_build_object('name', dn, 'full_name', dn);
  end if;
  return new;
end;
$$;

drop trigger if exists keep_dashboard_name on auth.users;
create trigger keep_dashboard_name
  before insert or update of raw_user_meta_data on auth.users
  for each row execute function public.keep_dashboard_name();

-- ---------------------------------------------------------------------
-- Templates: the thing people rank (e.g. "Cafeteria Food")
-- default_tiers: [{ "id": "s", "label": "S", "color": "#ff7f7f" }, ...]
-- list_count: number of public tier lists, kept up to date by a trigger
-- ---------------------------------------------------------------------
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  description text not null default '' check (char_length(description) <= 500),
  category text not null default 'Other',
  default_tiers jsonb not null,
  -- tier lists: the name of the row for items people can't rank (stored under
  -- "__unrankable" in tier_lists.placements; it doesn't count in the verdict)
  unrankable_label text not null default 'Unrankable' check (char_length(unrankable_label) between 1 and 40),
  -- public: listed in browse/search; unlisted: only reachable with the link
  visibility text not null default 'public' check (visibility in ('public', 'unlisted')),
  -- tier_list: rank items into tiers; bracket: a knockout tournament between the items
  format text not null default 'tier_list' check (format in ('tier_list', 'bracket', 'blind', 'koth')),
  -- brackets only: shuffled (random first round) or ordered (order added; last items get byes)
  bracket_order text not null default 'shuffled' check (bracket_order in ('shuffled', 'ordered')),
  -- brackets only: the first round, fixed so everyone fills out the same bracket.
  -- Two item ids per match, null for a bye: ["<id>", "<id>", "<id>", null, ...]
  bracket_seed jsonb,
  -- made by the quick tier list (/quick): left out of "My templates"
  is_quick boolean not null default false,
  list_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index templates_created_at_idx on public.templates (created_at desc);
create index templates_list_count_idx on public.templates (list_count desc);
create index templates_category_idx on public.templates (category);
create index templates_owner_idx on public.templates (owner_id);
create index templates_visibility_idx on public.templates (visibility, list_count desc);

-- ---------------------------------------------------------------------
-- Template items: the things inside a template (a dish, a game, ...)
-- image_path is a path inside the "item-images" storage bucket
-- ---------------------------------------------------------------------
create table public.template_items (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.templates (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  image_path text,          -- 256px thumbnail
  full_image_path text,     -- large version for the image viewer
  position integer not null default 0
);

create index template_items_template_idx on public.template_items (template_id, position);

-- ---------------------------------------------------------------------
-- Tier lists: one person's ranking of a template
-- tiers:      [{ "id": "s", "label": "S", "color": "#ff7f7f" }, ...]
-- placements: { "<tierId>": ["<itemId>", "<itemId>"], ... }  (ordered)
-- Items not in any tier are simply unranked.
-- ---------------------------------------------------------------------
create table public.tier_lists (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.templates (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  tiers jsonb not null,
  placements jsonb not null default '{}'::jsonb,
  -- bracket templates: the winner of every match, round by round, ending with the final;
  -- blind rankings: the top list; king of the hill: the winner of every match
  picks jsonb,
  -- king of the hill only: the order the items came in (the first is the first king)
  run_order jsonb,
  -- public: shown on the template page; unlisted: only with the link; private: owner only
  visibility text not null default 'public' check (visibility in ('public', 'unlisted', 'private')),
  -- derived from visibility by a trigger: "may people other than the owner open it?"
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tier_lists_template_idx on public.tier_lists (template_id, updated_at desc);
create index tier_lists_owner_idx on public.tier_lists (owner_id, updated_at desc);
-- One ranking per person per template (playing again replaces it)
create unique index tier_lists_one_per_template on public.tier_lists (owner_id, template_id);

-- Keep updated_at fresh
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger tier_lists_touch
  before update on public.tier_lists
  for each row execute function public.touch_updated_at();

-- is_public follows visibility, so the read policy below stays simple
create function public.sync_tier_list_is_public()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.is_public := new.visibility <> 'private';
  return new;
end;
$$;

create trigger tier_lists_sync_is_public
  before insert or update of visibility on public.tier_lists
  for each row execute function public.sync_tier_list_is_public();

-- Keep templates.list_count in sync (counts public lists only), used for "popular" sorting
create function public.refresh_template_list_count()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  t_id uuid;
begin
  t_id := coalesce(new.template_id, old.template_id);
  update public.templates
     set list_count = (
       select count(*) from public.tier_lists
        where template_id = t_id and visibility = 'public'
     )
   where id = t_id;
  return null;
end;
$$;

create trigger tier_lists_count
  after insert or update of is_public or delete on public.tier_lists
  for each row execute function public.refresh_template_list_count();

create trigger tier_lists_count_visibility
  after update of visibility on public.tier_lists
  for each row execute function public.refresh_template_list_count();

-- Trigger-only functions must not be callable through the API
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.refresh_template_list_count() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.sync_tier_list_is_public() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security
-- Templates and items are readable by everyone.
-- Tier lists: public ones are readable by everyone, private ones only by their owner.
-- Only owners can create, change or delete their own rows.
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.templates enable row level security;
alter table public.template_items enable row level security;
alter table public.tier_lists enable row level security;

create policy "profiles are public" on public.profiles
  for select using (true);
create policy "users update own profile" on public.profiles
  for update using ((select auth.uid()) = id);

create policy "templates are public" on public.templates
  for select using (true);
create policy "users create own templates" on public.templates
  for insert with check ((select auth.uid()) = owner_id);
create policy "users update own templates" on public.templates
  for update using ((select auth.uid()) = owner_id);
create policy "users delete own templates" on public.templates
  for delete using ((select auth.uid()) = owner_id);

create policy "template items are public" on public.template_items
  for select using (true);
-- One policy per action, so reading items only checks the simple "public" policy above
create policy "template owners add items" on public.template_items
  for insert with check (
    exists (select 1 from public.templates t
             where t.id = template_id and t.owner_id = (select auth.uid()))
  );
create policy "template owners update items" on public.template_items
  for update using (
    exists (select 1 from public.templates t
             where t.id = template_id and t.owner_id = (select auth.uid()))
  ) with check (
    exists (select 1 from public.templates t
             where t.id = template_id and t.owner_id = (select auth.uid()))
  );
create policy "template owners delete items" on public.template_items
  for delete using (
    exists (select 1 from public.templates t
             where t.id = template_id and t.owner_id = (select auth.uid()))
  );

-- Note: unlisted/private lists are still openable by direct link for the owner only.
create policy "public lists or own lists" on public.tier_lists
  for select using (is_public or (select auth.uid()) = owner_id);
create policy "users create own lists" on public.tier_lists
  for insert with check ((select auth.uid()) = owner_id);
create policy "users update own lists" on public.tier_lists
  for update using ((select auth.uid()) = owner_id);
create policy "users delete own lists" on public.tier_lists
  for delete using ((select auth.uid()) = owner_id);

-- ---------------------------------------------------------------------
-- Favorite templates: logged-in users can star templates to find them again
-- (the "Favorites" filter on /templates and the section on /me).
-- Only you can see, add or remove your own favorites.
create table public.template_favorites (
  -- auth.users, not profiles: a second templates<->profiles link through this table would make
  -- every "profiles(username)" embed on templates ambiguous in the API (HTTP 300)
  user_id uuid not null references auth.users (id) on delete cascade,
  template_id uuid not null references public.templates (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, template_id)
);

create index template_favorites_template_idx
  on public.template_favorites (template_id);

alter table public.template_favorites enable row level security;

create policy "users see own favorites" on public.template_favorites
  for select using ((select auth.uid()) = user_id);
create policy "users add own favorites" on public.template_favorites
  for insert with check ((select auth.uid()) = user_id);
create policy "users remove own favorites" on public.template_favorites
  for delete using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- Storage bucket for item images (public read, users write into their own folder)
-- Files are stored as "<user id>/<random>.<ext>"
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'item-images', 'item-images', true, 2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

create policy "item images are public" on storage.objects
  for select using (bucket_id = 'item-images');
create policy "users upload to own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "users delete own images" on storage.objects
  for delete to authenticated using (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------
-- Storage bucket for profile pictures (public read, users write into their own folder)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars', 'avatars', true, 524288,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

create policy "avatars are public" on storage.objects
  for select using (bucket_id = 'avatars');
create policy "users upload own avatar" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "users delete own avatar" on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------
-- Account deletion: lets a signed-in user delete their own account (and only their own).
-- Cascades to profiles -> templates -> items and tier lists.
-- The app removes the user's uploaded images through the Storage API.
-- ---------------------------------------------------------------------
create function public.delete_my_account()
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Admin: users list with real activity, suspend, log out everywhere, rename.
-- Add an admin with: insert into public.admins (user_id) values ('<user id>');
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create table if not exists public.suspensions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  by_id uuid references auth.users (id) on delete set null,
  reason text not null default '' check (char_length(reason) <= 300),
  until timestamptz not null,
  lifted_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.suspensions enable row level security;
create index if not exists suspensions_user_idx on public.suspensions (user_id, created_at desc);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create or replace function public.assert_admin()
returns void
language plpgsql
stable
security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end;
$$;

-- "Last active" is when a session was last refreshed: last_sign_in_at only changes on a real login
create or replace function public.admin_users()
returns table (
  id uuid,
  username text,
  avatar_path text,
  email text,
  joined_at timestamptz,
  last_sign_in_at timestamptz,
  last_active_at timestamptz,
  sessions integer,
  templates integer,
  rankings integer,
  banned_until timestamptz,
  is_admin boolean
)
language plpgsql
stable
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
    select
      u.id,
      p.username,
      p.avatar_path,
      u.email::text,
      u.created_at,
      u.last_sign_in_at,
      greatest(
        u.last_sign_in_at,
        (select max(coalesce(s.refreshed_at at time zone 'utc', s.updated_at))
          from auth.sessions s where s.user_id = u.id)
      ),
      (select count(*)::integer from auth.sessions s where s.user_id = u.id),
      (select count(*)::integer from public.templates t
        where t.owner_id = u.id and not t.is_quick),
      (select count(*)::integer from public.tier_lists l where l.owner_id = u.id),
      case when u.banned_until > now() then u.banned_until end,
      exists (select 1 from public.admins a where a.user_id = u.id)
    from auth.users u
    join public.profiles p on p.id = u.id
    order by 7 desc nulls last;
end;
$$;

create or replace function public.admin_user(target uuid)
returns jsonb
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  result jsonb;
begin
  perform public.assert_admin();
  select jsonb_build_object(
    'id', u.id,
    'username', p.username,
    'avatar_path', p.avatar_path,
    'email', u.email,
    'email_confirmed', u.email_confirmed_at is not null,
    'has_password', coalesce(u.encrypted_password, '') <> '',
    'joined_at', u.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'banned_until', case when u.banned_until > now() then u.banned_until end,
    'is_admin', exists (select 1 from public.admins a where a.user_id = u.id),
    'identities', coalesce((
      select jsonb_agg(jsonb_build_object(
        'provider', i.provider,
        'email', i.email,
        'created_at', i.created_at,
        'last_sign_in_at', i.last_sign_in_at
      ) order by i.created_at)
      from auth.identities i where i.user_id = u.id
    ), '[]'::jsonb),
    'sessions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'user_agent', s.user_agent,
        'created_at', s.created_at,
        'active_at', coalesce(s.refreshed_at at time zone 'utc', s.updated_at)
      ) order by coalesce(s.refreshed_at at time zone 'utc', s.updated_at) desc)
      from auth.sessions s where s.user_id = u.id
    ), '[]'::jsonb),
    'suspension', (
      select jsonb_build_object(
        'reason', x.reason,
        'until', x.until,
        'created_at', x.created_at,
        'by', (select bp.username from public.profiles bp where bp.id = x.by_id)
      )
      from public.suspensions x
      where x.user_id = u.id and x.lifted_at is null and x.until > now()
      order by x.created_at desc
      limit 1
    ),
    'templates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'format', t.format,
        'visibility', t.visibility, 'created_at', t.created_at,
        'rankings', (select count(*) from public.tier_lists l where l.template_id = t.id)
      ) order by t.created_at desc)
      from public.templates t where t.owner_id = u.id and not t.is_quick
    ), '[]'::jsonb),
    'rankings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'title', l.title, 'format', t.format,
        'visibility', l.visibility, 'created_at', l.created_at
      ) order by l.created_at desc)
      from public.tier_lists l join public.templates t on t.id = l.template_id
      where l.owner_id = u.id
    ), '[]'::jsonb)
  )
  into result
  from auth.users u
  join public.profiles p on p.id = u.id
  where u.id = target;
  return result;
end;
$$;

-- Ends every session: they're logged out on every device the next time their browser checks in
create or replace function public.admin_logout_everywhere(target uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  delete from auth.refresh_tokens where user_id = target::text;
  delete from auth.sessions where user_id = target;
end;
$$;

create or replace function public.admin_suspend(target uuid, days integer, reason text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  ends timestamptz := case when days is null then now() + interval '100 years'
    else now() + make_interval(days => days) end;
begin
  perform public.assert_admin();
  if target = (select auth.uid()) then
    raise exception 'You can''t suspend yourself' using errcode = '22023';
  end if;
  if days is not null and days not in (1, 7, 30) then
    raise exception 'Unknown length' using errcode = '22023';
  end if;
  update auth.users set banned_until = ends where id = target;
  insert into public.suspensions (user_id, by_id, reason, until)
    values (target, (select auth.uid()), left(coalesce(reason, ''), 300), ends);
  perform public.admin_logout_everywhere(target);
end;
$$;

create or replace function public.admin_lift_suspension(target uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  update auth.users set banned_until = null where id = target;
  update public.suspensions set lifted_at = now()
    where user_id = target and lifted_at is null and until > now();
end;
$$;

-- The profiles trigger keeps the Supabase Auth display name in sync
create or replace function public.admin_rename(target uuid, new_username text)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  if new_username !~ '^[a-zA-Z0-9_]{3,30}$' then
    raise exception 'Invalid username' using errcode = '22023';
  end if;
  update public.profiles set username = new_username, needs_username = false
    where id = target;
end;
$$;

revoke all on function public.assert_admin() from public, anon;
revoke all on function public.admin_users() from public, anon;
revoke all on function public.admin_user(uuid) from public, anon;
revoke all on function public.admin_logout_everywhere(uuid) from public, anon;
revoke all on function public.admin_suspend(uuid, integer, text) from public, anon;
revoke all on function public.admin_lift_suspension(uuid) from public, anon;
revoke all on function public.admin_rename(uuid, text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_users() to authenticated;
grant execute on function public.admin_user(uuid) to authenticated;
grant execute on function public.admin_logout_everywhere(uuid) to authenticated;
grant execute on function public.admin_suspend(uuid, integer, text) to authenticated;
grant execute on function public.admin_lift_suspension(uuid) to authenticated;
grant execute on function public.admin_rename(uuid, text) to authenticated;

-- Reports: logged-in users report templates and rankings; 3 open reports from different people
-- hide the item from everyone but its owner and admins until an admin decides.
alter table public.templates add column if not exists hidden_at timestamptz;
alter table public.tier_lists add column if not exists hidden_at timestamptz;

-- Restrictive: added on top of the existing read policies, so hidden rows disappear for everyone
-- else (browse, the front page, the sitemap, direct links all get nothing back)
drop policy if exists "hidden templates only for owner and admins" on public.templates;
create policy "hidden templates only for owner and admins" on public.templates
  as restrictive for select
  using (hidden_at is null or owner_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "hidden lists only for owner and admins" on public.tier_lists;
create policy "hidden lists only for owner and admins" on public.tier_lists
  as restrictive for select
  using (hidden_at is null or owner_id = (select auth.uid()) or (select public.is_admin()));

-- Owners can update their own rows, so without this they could unhide their own content
create or replace function public.keep_hidden_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.hidden_at is distinct from old.hidden_at and current_user = 'authenticated' then
    new.hidden_at := old.hidden_at;
  end if;
  return new;
end;
$$;
drop trigger if exists templates_keep_hidden_at on public.templates;
create trigger templates_keep_hidden_at
  before update on public.templates
  for each row execute function public.keep_hidden_at();
drop trigger if exists tier_lists_keep_hidden_at on public.tier_lists;
create trigger tier_lists_keep_hidden_at
  before update on public.tier_lists
  for each row execute function public.keep_hidden_at();

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('template', 'list')),
  target_id uuid not null,
  reporter_id uuid references auth.users (id) on delete set null,
  reason text not null check (reason in ('sexual', 'hate', 'violence', 'spam', 'username', 'other')),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid references auth.users (id) on delete set null,
  outcome text check (outcome in ('restored', 'kept_hidden'))
);
alter table public.reports enable row level security;
create index if not exists reports_target_idx on public.reports (target_type, target_id);
-- One open report per person per item
create unique index if not exists reports_one_open_per_person
  on public.reports (target_type, target_id, reporter_id) where handled_at is null;

create or replace function public.report_content(kind text, target uuid, reason text, note text)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  owner uuid;
  reporters integer;
begin
  if me is null then
    raise exception 'Log in to report' using errcode = '42501';
  end if;
  if kind = 'template' then
    select t.owner_id into owner from public.templates t where t.id = target;
  elsif kind = 'list' then
    select l.owner_id into owner from public.tier_lists l
      where l.id = target and l.visibility <> 'private';
  else
    raise exception 'Unknown kind' using errcode = '22023';
  end if;
  if owner is null then
    raise exception 'Not found' using errcode = 'P0002';
  end if;
  if owner = me then
    raise exception 'You can''t report your own' using errcode = '22023';
  end if;
  if (select count(*) from public.reports r
      where r.reporter_id = me and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many reports' using errcode = '54000';
  end if;

  insert into public.reports (target_type, target_id, reporter_id, reason, note)
    values (kind, target, me, reason, left(coalesce(note, ''), 300))
    on conflict do nothing;

  select count(distinct r.reporter_id) into reporters from public.reports r
    where r.target_type = kind and r.target_id = target and r.handled_at is null;
  if reporters >= 3 then
    if kind = 'template' then
      update public.templates set hidden_at = coalesce(hidden_at, now()) where id = target;
    else
      update public.tier_lists set hidden_at = coalesce(hidden_at, now()) where id = target;
    end if;
  end if;
  return 'ok';
end;
$$;

-- Every reported item, with its reports, newest activity first
create or replace function public.admin_reports()
returns jsonb
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  result jsonb;
begin
  perform public.assert_admin();
  with targets as (
    select r.target_type, r.target_id,
      max(r.created_at) as last_at,
      count(*) filter (where r.handled_at is null) as open_count,
      max(r.handled_at) as handled_at
    from public.reports r
    group by r.target_type, r.target_id
  ),
  info as (
    select x.*,
      case when x.target_type = 'template' then t.title else l.title end as title,
      case when x.target_type = 'template' then t.format else lt.format end as format,
      case when x.target_type = 'template' then t.visibility else l.visibility end as visibility,
      case when x.target_type = 'template' then t.hidden_at else l.hidden_at end as hidden_at,
      case when x.target_type = 'template' then t.owner_id else l.owner_id end as owner_id,
      case when x.target_type = 'template' then t.id else l.template_id end as template_id
    from targets x
    left join public.templates t on x.target_type = 'template' and t.id = x.target_id
    left join public.tier_lists l on x.target_type = 'list' and l.id = x.target_id
    left join public.templates lt on lt.id = l.template_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'kind', i.target_type,
    'id', i.target_id,
    'title', i.title,
    'format', i.format,
    'visibility', i.visibility,
    'hidden_at', i.hidden_at,
    'deleted', i.title is null,
    'open', i.open_count,
    'last_at', i.last_at,
    'handled_at', i.handled_at,
    'owner_id', i.owner_id,
    'owner', (select p.username from public.profiles p where p.id = i.owner_id),
    'pictures', coalesce((
      select jsonb_agg(ti.image_path order by ti.position)
      from (select image_path, position from public.template_items
            where template_id = i.template_id and image_path is not null
            order by position limit 4) ti
    ), '[]'::jsonb),
    'reports', (
      select jsonb_agg(jsonb_build_object(
        'reason', r.reason,
        'note', r.note,
        'created_at', r.created_at,
        'reporter', (select p.username from public.profiles p where p.id = r.reporter_id),
        'handled_at', r.handled_at,
        'outcome', r.outcome
      ) order by r.created_at desc)
      from public.reports r
      where r.target_type = i.target_type and r.target_id = i.target_id
    )
  ) order by (i.open_count > 0) desc, i.last_at desc), '[]'::jsonb)
  into result
  from info i;
  return result;
end;
$$;

create or replace function public.admin_resolve_reports(kind text, target uuid, keep_hidden boolean)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.reports
    set handled_at = now(), handled_by = (select auth.uid()),
        outcome = case when keep_hidden then 'kept_hidden' else 'restored' end
    where target_type = kind and target_id = target and handled_at is null;
  if kind = 'template' then
    update public.templates
      set hidden_at = case when keep_hidden then coalesce(hidden_at, now()) end
      where id = target;
  elsif kind = 'list' then
    update public.tier_lists
      set hidden_at = case when keep_hidden then coalesce(hidden_at, now()) end
      where id = target;
  end if;
end;
$$;

revoke all on function public.report_content(text, uuid, text, text) from public, anon;
revoke all on function public.admin_reports() from public, anon;
revoke all on function public.admin_resolve_reports(text, uuid, boolean) from public, anon;
grant execute on function public.report_content(text, uuid, text, text) to authenticated;
grant execute on function public.admin_reports() to authenticated;
grant execute on function public.admin_resolve_reports(text, uuid, boolean) to authenticated;
-- The restrictive policies call it for visitors too
grant execute on function public.is_admin() to anon;

-- Admins can delete a duplicate template (its rankings go with it)
create or replace function public.admin_delete_template(target uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public.assert_admin();
  delete from public.templates where id = target;
end;
$$;
revoke all on function public.admin_delete_template(uuid) from public, anon;
grant execute on function public.admin_delete_template(uuid) to authenticated;

-- Security sweep: items of hidden templates are hidden too; internal functions aren't callable
create policy "items only with a visible template" on public.template_items
  as restrictive for select
  using (exists (select 1 from public.templates t where t.id = template_id));
revoke all on function public.sync_display_name() from public, anon, authenticated;
revoke all on function public.assert_admin() from public, anon, authenticated;
