-- Tier lists get a row for items people can't rank. They're stored under the
-- "__unrankable" key in tier_lists.placements (no tier for it) and don't count in
-- the verdict. The template's creator names the row.
alter table public.templates
  add column if not exists unrankable_label text not null default 'Unrankable'
  check (char_length(unrankable_label) between 1 and 40);

-- The Marvel template (and DCEU & DCU, 8708bb98-52cc-4d84-8d8e-9c6b9443be96, run
-- the same way) had a "Haven't seen" tier: its items move to the new row, the
-- tier goes away and the row takes its name. updated_at is left alone, so the
-- rankings don't show as "edited" today.
begin;

alter table public.tier_lists disable trigger tier_lists_touch;

with moved as (
  select l.id, tier->>'id' as tier_id
  from public.tier_lists l,
    jsonb_array_elements(l.tiers) tier
  where l.template_id = '05512296-c37c-4f81-97f3-07229125ef04'
    and replace(tier->>'label', '’', '''') ilike 'haven''t seen'
)
update public.tier_lists l
set
  placements = (l.placements - moved.tier_id)
    || jsonb_build_object(
      '__unrankable',
      coalesce(l.placements->'__unrankable', '[]'::jsonb)
        || coalesce(l.placements->moved.tier_id, '[]'::jsonb)
    ),
  tiers = (
    select coalesce(jsonb_agg(t.value order by t.ordinality), '[]'::jsonb)
    from jsonb_array_elements(l.tiers) with ordinality t
    where t.value->>'id' <> moved.tier_id
  )
from moved
where l.id = moved.id;

alter table public.tier_lists enable trigger tier_lists_touch;

update public.templates
set
  default_tiers = (
    select jsonb_agg(t.value order by t.ordinality)
    from jsonb_array_elements(default_tiers) with ordinality t
    where replace(t.value->>'label', '’', '''') not ilike 'haven''t seen'
  ),
  unrankable_label = 'Haven''t seen'
where id = '05512296-c37c-4f81-97f3-07229125ef04';

commit;
