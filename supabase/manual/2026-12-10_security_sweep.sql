-- Security sweep (Dec 2026)

-- Usernames: the site only allows letters, numbers and underscores; make the database agree, so
-- nobody can use spaces or look-alike letters (a Cyrillic "а" in "Glaxer") through the API
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username ~ '^[A-Za-z0-9_]{3,30}$');

-- A sign-up whose metadata has a username that doesn't fit (e.g. from a login provider) gets the
-- placeholder and picks a name on /welcome, instead of failing on the check above
create or replace function public.handle_new_user()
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

-- Items of a hidden template disappear with it (the templates rule decides what's visible)
drop policy if exists "items only with a visible template" on public.template_items;
create policy "items only with a visible template" on public.template_items
  as restrictive for select
  using (exists (select 1 from public.templates t where t.id = template_id));

-- Trigger and helper functions nobody needs to call through the API
revoke all on function public.sync_display_name() from public, anon, authenticated;
revoke all on function public.assert_admin() from public, anon, authenticated;

-- At most 20 reports per person per day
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

notify pgrst, 'reload schema';
