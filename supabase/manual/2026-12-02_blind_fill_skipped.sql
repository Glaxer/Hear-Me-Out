-- Blind rankings no longer skip items: every item gets a spot.
-- Rankings made before that are top 10s that left items out. Add the left-out items at the
-- end (#11, #12, ...) in the template's item order, since the order they were shown in
-- wasn't saved.

update public.tier_lists l
set picks = l.picks || (
  select jsonb_agg(i.id::text order by i.position)
  from public.template_items i
  where i.template_id = l.template_id
    and not (l.picks ? i.id::text)
)
from public.templates t
where t.id = l.template_id
  and t.format = 'blind'
  and jsonb_array_length(l.picks) < (
    select count(*) from public.template_items i where i.template_id = l.template_id
  );
