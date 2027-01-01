-- A brake on the first price alignment (owner, 1 Jan 2027, session M5; docs/handoff/SMART-PRICING.md, "The brake").
--   1. In a store's one first alignment a price falls the whole way, but rises by at most `first_rise_bps`; the rest climbs at the nightly limit.
--   2. In every store, every night, smart pricing on or off: no price rises to where it costs the shopper more at the door than the cheapest
--      similar store and `rise_above_similar_bps`. It takes no price down: that is `similar_store_above_bps`, where a store follows similar stores.
-- _shared/pricing/smart.ts works the prices out with the same two figures; this is the lock behind it.
-- The owner's two figures are not in this public file: they are loaded into the table. Until then the strictest counts: the nightly limit, and nothing above the similar store.
-- Taken back by docs/handoff/undo/first-alignment-brake-undo.sql.
alter table public.price_rules
  add column first_rise_bps integer check (first_rise_bps between 0 and 5000),
  add column rise_above_similar_bps integer check (rise_above_similar_bps between 0 and 5000);
comment on column public.price_rules.first_rise_bps is 'The most a price rises in the store''s first alignment. Empty: the nightly limit.';
comment on column public.price_rules.rise_above_similar_bps is 'Every store: no price rises above the cheapest similar store, delivery included, and this much. Empty: nothing above it.';

create function public.price_rise_held(p_store text, p_listing uuid, p_old bigint, p_new bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select p_new > p_old and exists (
    select 1 from public.brain_listings b join public.price_rules r on r.store_code = p_store join public.store_commerce_facts f on f.store_code = p_store
      cross join lateral (select min(x.price_minor + x.delivery_minor) as door from public.similar_store_prices x
        where x.store_code = p_store and x.sku = b.sku and x.checked_on > (now() - make_interval(days => r.compare_days))::date) s
      cross join lateral (select case when p_new >= (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' limit 1) then 0 else coalesce(f.delivery_fee_minor, 0) end as fee) d
     where b.store_code = p_store and b.listing_id = p_listing and (p_new + d.fee)::numeric * 10000 > s.door::numeric * (10000 + coalesce(r.rise_above_similar_bps, 0))) $$;
revoke all on function public.price_rise_held(text, uuid, bigint, bigint) from public, anon, authenticated;

create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception $q$% holds the text % times: %$q$, p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.smart_step_ok(text,uuid,bigint,bigint,bigint,bigint)', $o$(public.price_alignment_running(p_store) or ($o$,
  $n$((public.price_alignment_running(p_store) and (p_new <= p_old or (p_new - p_old) * 10000 <= p_old * (select coalesce(r.first_rise_bps, 500) from public.price_rules r where r.store_code = p_store))) or ($n$);
select pg_temp.swap('public.brain_reprice_apply_rules(text)', $o$    -- The owner's 40% limit (20 and 22 Dec 2026)$o$,
  $n$    -- No price rises above the cheapest similar store and a little (owner, 1 Jan 2027). The price stays as it is.
    if public.price_rise_held(p_store, p.listing_id, p.old_price_minor, p.new_price_minor) then
      update public.brain_reprice_proposals set status = 'rejected', decided_at = now(), decided_via = 'rules' where id = p.id;
      v_capped := v_capped + 1; continue;
    end if;
    -- The owner's 40% limit (20 and 22 Dec 2026)$n$);
drop function pg_temp.swap(text, text, text);
