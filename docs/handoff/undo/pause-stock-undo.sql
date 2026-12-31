-- Takes 20270124092000_pause_stock_stands_still.sql back: the guess of what others sold counts the time of the pause again.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.stock_left(text, text[], timestamptz)', $n$greatest(extract(epoch from least(p_now, (select z.since from public.catalogue_pause z)) - c.read_at), 0)$n$,
  $o$greatest(extract(epoch from p_now - c.read_at), 0)$o$);
