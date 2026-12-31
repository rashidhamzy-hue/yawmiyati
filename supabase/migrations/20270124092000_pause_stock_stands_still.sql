-- While the catalogue work is paused (20270124090000) the guess of what other shops sold since Taager's last count stands still at the moment the pause
-- began. Without this it grows every hour, and stock control would close one product after another until the next sync. Nobody can order meanwhile, so
-- nothing can be oversold; a new count is used as it is, and when the pause ends the guess counts the whole time again.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.stock_left(text, text[], timestamptz)', $o$greatest(extract(epoch from p_now - c.read_at), 0)$o$,
  $n$greatest(extract(epoch from least(p_now, (select z.since from public.catalogue_pause z)) - c.read_at), 0)$n$);
-- What closed after the pause began opens again.
delete from public.stock_steps s using public.catalogue_pause c where s.step = 'closed' and s.since >= c.since;
select public.stock_steps_refresh(r.store_code) from public.stock_rules r where r.enabled and public.catalogue_paused();
