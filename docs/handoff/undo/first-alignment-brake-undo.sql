-- Takes the brake on the first alignment back. Undoes supabase/migrations/20270202090000_first_alignment_brake.sql. The newest undo file first (README.md).
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception $q$% holds the text % times: %$q$, p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.smart_step_ok(text,uuid,bigint,bigint,bigint,bigint)', $n$((public.price_alignment_running(p_store) and (p_new <= p_old or (p_new - p_old) * 10000 <= p_old * (select coalesce(r.first_rise_bps, 500) from public.price_rules r where r.store_code = p_store))) or ($n$,
  $o$(public.price_alignment_running(p_store) or ($o$);
select pg_temp.swap('public.brain_reprice_apply_rules(text)', $n$    -- No price rises above the cheapest similar store and a little (owner, 1 Jan 2027). The price stays as it is.
    if public.price_rise_held(p_store, p.listing_id, p.old_price_minor, p.new_price_minor) then
      update public.brain_reprice_proposals set status = 'rejected', decided_at = now(), decided_via = 'rules' where id = p.id;
      v_capped := v_capped + 1; continue;
    end if;
    -- The owner's 40% limit (20 and 22 Dec 2026)$n$,
  $o$    -- The owner's 40% limit (20 and 22 Dec 2026)$o$);
drop function pg_temp.swap(text, text, text);
drop function public.price_rise_held(text, uuid, bigint, bigint);
alter table public.price_rules drop column first_rise_bps, drop column rise_above_similar_bps;
