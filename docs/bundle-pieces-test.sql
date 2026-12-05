-- Rollback-only test for 20261211350000_bundle_pieces.sql: packaging is not a piece; the card's kind follows the count.
begin;
do $$
begin
  if public.bundle_pieces('[{"name":"فرشاة تصفيف حرارية","quantity":1},{"name":"صندوق هدية","quantity":1}]') <> 1 then raise exception 'gift box counted as a piece'; end if;
  if public.bundle_pieces('[{"name":"شامبو صبغة","quantity":3}]') <> 3 then raise exception 'a pack of 3 is 3 pieces'; end if;
  if public.bundle_pieces('[{"name":"مشط","quantity":1},{"name":"شامبو","quantity":1}]') <> 2 then raise exception 'mixed set of 2'; end if;
  if public.bundle_pieces('[{"name":"جهاز","quantity":1},{"name":"علبة الهدية","quantity":1}]') <> 1 then raise exception 'gift case counted'; end if;
  if public.bundle_pieces(null) <> 0 or public.bundle_pieces('{}') <> 0 then raise exception 'empty input'; end if;
  -- A set is 2+ DIFFERENT real pieces (20261211370000_set_needs_two_kinds.sql).
  if public.bundle_kinds('[{"name":"شامبو صبغة","quantity":3}]') <> 1 then raise exception 'a pack of one product is one kind'; end if;
  if public.bundle_kinds('[{"name":"مشط","quantity":1},{"name":"شامبو","quantity":2}]') <> 2 then raise exception 'two kinds'; end if;
  if public.bundle_kinds('[{"name":"فرشاة","quantity":1},{"name":"صندوق هدية","quantity":1}]') <> 1 then raise exception 'gift box is not a kind'; end if;
  if public.bundle_kinds(null) <> 0 then raise exception 'empty input'; end if;
  if position('bundle_kinds' in pg_get_functiondef('public.public_catalog_live(text)'::regprocedure)) = 0
     or position('bundle_kinds' in pg_get_functiondef('public.public_catalog_live_page(text,integer,integer)'::regprocedure)) = 0
  then raise exception 'catalogue kind does not use bundle_kinds'; end if;
end $$;
rollback;
