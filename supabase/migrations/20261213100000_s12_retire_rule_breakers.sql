-- Session 12 (10 Dec 2026): the storefront audit found four live products that break the owner's standing rules
-- (CLAUDE.md section 3). They are retired; a listing that is not there or already retired is skipped.
--   sa 95264582…  waist and thigh belt with a massager: worn on the body and sold by waist size (no fashion; the same
--                 kind of "waist trimmer" was refused in session 11).
--   sa 3aa0ccd8…  3-piece set of the same belt, a trainer and a worn shoulder corrector: sold by waist size.
--   sa 58602182…  "hair growth" serum: the product's own name is a medical claim (never sold).
--   ae 7d7895de…  FEG Plus scalp spray "to limit hair loss": a medical claim in the title (never sold).
do $$
declare
  rows text[][] := array[
    ['sa', '95264582-b71f-4fab-b1e6-13b388d292ed', 'Session 12: a belt worn on the waist and thigh and sold by waist size (no fashion, no waist trimmers).'],
    ['sa', '3aa0ccd8-d570-40f7-bf8a-5ba4cecfece3', 'Session 12: a set built on a belt worn on the waist and a worn shoulder corrector, sold by waist size (no fashion).'],
    ['sa', '58602182-e393-4b0a-bed9-d1d080dfdd61', 'Session 12: sold as a hair-growth serum; a medical claim is never sold.'],
    ['ae', '7d7895de-f004-4d24-b68a-56bcfc99b58f', 'Session 12: sold to limit hair loss; a medical claim is never sold.']
  ];
  i int; n int := 0;
begin
  for i in 1 .. array_length(rows, 1) loop
    if exists (select 1 from public.brain_listings where store_code = rows[i][1] and listing_id = rows[i][2]::uuid
                 and coalesce(paused->>'kind', '') <> 'retired') then
      perform public.brain_retire_listing(rows[i][1], array[rows[i][2]::uuid], rows[i][3]);
      n := n + 1;
    end if;
  end loop;
  raise notice 's12 rule breakers: % retired', n;
end $$;
