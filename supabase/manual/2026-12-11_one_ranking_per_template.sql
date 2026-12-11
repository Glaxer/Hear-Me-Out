-- One ranking per person per template, so nobody counts twice in the verdict.
-- Playing a blind ranking or king of the hill again replaces your ranking instead.
create unique index if not exists tier_lists_one_per_template
  on public.tier_lists (owner_id, template_id);
