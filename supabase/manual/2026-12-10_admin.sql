-- Admin: a users list with real activity, plus suspend, log out everywhere and rename.
-- Nothing here is reachable through the API tables: the admins and suspensions tables have
-- row level security on and no policies, and every admin_* function checks is_admin() first.
--
-- After running this, make yourself an admin once (your own user id from Authentication → Users):
--   insert into public.admins (user_id) values ('<your user id>');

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
        'visibility', t.visibility, 'created_at', t.created_at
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

notify pgrst, 'reload schema';
