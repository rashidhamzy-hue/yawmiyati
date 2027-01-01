-- Takes 20270116090000_recall.sql back. A product recalled now is on sale again: first retire it (brain_retire_listing).
-- It refuses while a recall is open: the product would be on sale again at once (session K).
do $$ begin if exists (select 1 from public.product_recalls r where r.ended_at is null) then raise exception 'a product is recalled: retire it (brain_retire_listing) and end the recall first'; end if; end $$;
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

select pg_temp.swap('public.public_product_status(text, text)', $n$  if public.is_recalled(p_store, b.sku) then return jsonb_build_object('state', 'gone'); end if;
  v_class := public.listing_pause_class(b.paused);$n$, $o$  v_class := public.listing_pause_class(b.paused);$o$);
select pg_temp.swap('public.brain_listing_state_base(text)', $n$      when b.sku = any((select called.skus from called)::text[]) or ((select cardinality(called.skus) from called) > 0 and exists (select 1 from jsonb_array_elements(public.taager_contents(t.detail)) c where c->>'id' = any((select called.skus from called)::text[]))) then 'recalled'
      when b.paused is not null then 'paused'$n$, $o$      when b.paused is not null then 'paused'$o$);
select pg_temp.swap('public.brain_listing_state_base(text)', $n$  called as materialized (select public.recalled_now(p_store) as skus),
  lost as materialized ($n$, $o$  lost as materialized ($o$);
drop function public.owner_recall_orders(uuid); drop function public.owner_recalls(); drop function public.recall_orders(uuid); drop function public.owner_recall_end(uuid); drop function public.owner_recall(jsonb, text);
drop function public.owner_recall_find(text, text); drop function public.recall_words(text); drop function public.is_recalled(text, text); drop function public.recalled_now(text); drop table public.product_recalls;
