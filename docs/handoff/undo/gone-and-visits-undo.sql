-- Undo of 20270131110000_gone_and_visits.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.taager_after_sync_take(timestamptz)', $o$s.completed_at < p_now - interval '20 seconds'$o$, $n$s.completed_at < p_now - interval '2 minutes'$n$);
select pg_temp.swap('public.public_product_status(text,text)', $o$case when v_to is null then jsonb_build_object('state', 'gone', 'category', b.category, 'title', b.page->>'title') else$o$, $n$case when v_to is null then jsonb_build_object('state', 'gone') else$n$);
select pg_temp.swap('public.public_product_status(text,text)', $o$and (a.removed_at is not null or a.counted > public.listing_wait(p_store, v_id))) then$o$, $n$and a.counted > interval '60 days') then$n$);
select pg_temp.swap('public.public_product_status(text,text)', $o$is distinct from 'ended') then return jsonb_build_object('state', 'gone', 'category', b.category); end if;$o$, $n$is distinct from 'ended') then return jsonb_build_object('state', 'gone'); end if;$n$);
select pg_temp.swap('public.public_product_status(text,text)', $o$if public.is_recalled(p_store, b.sku) then return jsonb_build_object('state', 'gone', 'category', b.category); end if;$o$, $n$if public.is_recalled(p_store, b.sku) then return jsonb_build_object('state', 'gone'); end if;$n$);
select pg_temp.swap('public.listing_absence_count(text)', $o$  get diagnostics n = row_count;
  with g as materialized (
    select a.listing_id, b.sku is not null and public.taager_gone(p_store, b.sku) as gone, a.removed_at is not null as known
      from public.listing_absence a join public.brain_listings b on (b.store_code, b.listing_id) = (a.store_code, a.listing_id) where a.store_code = p_store),
  -- A reading that loses more than a tenth of the store at once (and more than a few) is not believed: those pages wait like the others.
  f as (select count(*) filter (where g.gone and not g.known) <= greatest(5, (select count(*) from public.public_snapshot_pages p where p.store_code = p_store) / 10) as believed from g)
  update public.listing_absence a set removed_at = case when g.gone then now() end
    from g, f where a.store_code = p_store and a.listing_id = g.listing_id and g.gone <> g.known and (not g.gone or f.believed);
$o$, $n$  get diagnostics n = row_count;
$n$);
drop function public.public_feed_absent(text);
drop function public.listing_wait(text, uuid);
drop function public.public_visit_note(text, integer, text);
alter table public.listing_absence drop column removed_at;
drop table public.listing_outside;
drop function pg_temp.swap(text, text, text);
