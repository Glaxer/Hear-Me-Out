-- Duplicate templates: the admin user panel shows how many rankings each template has, and an
-- admin can delete a duplicate copy (its rankings go with it). Accounts are never deleted here.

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

notify pgrst, 'reload schema';
