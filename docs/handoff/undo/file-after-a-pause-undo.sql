-- Takes back 20270129090000_file_after_a_pause.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.owner_catalogue_resume()', $o$  update public.catalogue_pause set since = null, ended_at = now(), ended_by = auth.uid() where one and since is not null;
  v_was := found;
  if v_was then
$o$, $n$  if v_was then
    update public.catalogue_pause set since = null, ended_at = now(), ended_by = auth.uid() where one;
$n$);
select pg_temp.swap('public.taager_import_end(text, uuid)', $o$rows_received >= v_last.rows_received * 0.9
      -- the owner said yes to it, or it was judged good after days without a whole file (taager_file_compare)
      or verdict = 'accepted' or (verdict = 'passed' and v_last.completed_at < clock_timestamp() - interval '3 days'))$o$, $n$rows_received >= v_last.rows_received * 0.9)$n$);
select pg_temp.swap('public.taager_file_compare(text, uuid)', $o$  -- Each full day beyond the second since the last whole file lets a little more differ.
  select greatest(0, floor(extract(epoch from now() - max(x.completed_at)) / 86400)::integer - 2) into v_days from public.taager_sync_batches x where x.market = p_store and x.is_full and x.completed_at is not null;
  v_days := coalesce(v_days, 0);
  l.missing_share_bps := greatest(l.missing_share_bps, least(l.missing_share_bps + v_days * 150, 4000)); l.lot_share_bps := greatest(l.lot_share_bps, least(l.lot_share_bps + v_days * 100, 3000)); l.any_share_bps := greatest(l.any_share_bps, least(l.any_share_bps + v_days * 200, 6000));
  select count(*) as rows, count(*) filter (where r.known)$o$, $n$  select count(*) as rows, count(*) filter (where r.known)$n$);
select pg_temp.swap('public.taager_file_compare(text, uuid)', $o$v_why text[] := '{}'; v_days integer := 0;$o$, $n$v_why text[] := '{}';$n$);
drop function pg_temp.swap(text, text, text);
