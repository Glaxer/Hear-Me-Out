-- Reports: logged-in users report templates and rankings. 3 open reports from different
-- people hide the item from everyone but its owner and admins, until an admin brings it back
-- or keeps it hidden. Reports are only reachable through the functions below.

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

notify pgrst, 'reload schema';
