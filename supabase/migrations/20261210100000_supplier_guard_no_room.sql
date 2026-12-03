-- The supplier-data guard, first live read (3 Dec 2026): 94 Saudi rows had "no room at Taager's minimum", and 74 of
-- them are ordinary products (kettle, air fryer, blender) where Taager's minimum is its cost plus 1 to 5 SAR. Like a
-- minimum EQUAL to cost, that is Taager's way of leaving the selling price to the merchant, not broken data: such
-- products are priced from shop research and rank last in a build by themselves. The placeholder rows the rule was
-- written for (cost 980-1000 against a 1000 minimum) are caught by "cost far from similar products". Rule removed.
do $$
declare s text := pg_get_functiondef('public.supplier_data_issues(text)'::regprocedure);
  a text := $a$            case when t.floor is not null and t.floor < t.cost then 'minimum_under_cost'
                 when t.floor is not null and t.floor > t.cost and (t.floor - t.cost) * 10000 < 300 * t.floor then 'no_room_at_minimum' end,$a$;
  b text := $b$            case when t.floor is not null and t.floor < t.cost then 'minimum_under_cost' end,$b$;
begin
  if (length(s) - length(replace(s, a, ''))) / length(a) <> 1 then raise exception 'supplier_guard_anchor'; end if;
  execute replace(s, a, b);
end $$;
