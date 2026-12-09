-- King of the hill: a fourth template format. One run deals the items in an order; the first
-- is king and every next item challenges the king. tier_lists.picks holds the winner of every
-- match and the new run_order column the order the items came in. The order setting reuses
-- templates.bracket_order.
alter table public.templates
  drop constraint if exists templates_format_check,
  add constraint templates_format_check
    check (format in ('tier_list', 'bracket', 'blind', 'koth'));

alter table public.tier_lists
  add column if not exists run_order jsonb;
