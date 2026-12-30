-- A wrong Taager file can never move a price (owner, 30 Dec 2026; docs/handoff/HELD-FILES.md).
-- Until now every part of a file went straight into the catalogue. From here on a file first waits in taager_file_rows, is compared as a whole with the
-- last good figures, and only then goes in:
--   passed   goes in by itself; a single product whose price jumped extremely stays on its last good price and off sale (taager_price_holds)
--   held     a sign of the whole file (all prices x10, another store, half a file ...): nothing of it is used until the owner accepts it
-- A held file has no completed_at, so every reader ("last sync", late sync, gone products) goes on as if it had never come.
-- Undo: docs/handoff/undo/held-files-undo.sql

create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_old, 90); end if;
  execute replace(d, p_old, p_new);
end $$;

/* The limits, one line per store. Chosen from the 162 real files of 29 November to 30 December 2026: on an ordinary day at most 4.2% of the prices moved. */
create table public.taager_file_limits(
  store_code text primary key references public.stores(code),
  jump_factor numeric not null default 2.5 check (jump_factor > 1),           -- one product: price, cost, sale or price of several, so many times more or less
  lot_bps integer not null default 1000 check (lot_bps > 0),                  -- "moved a lot": by more than 10%
  lot_share_bps integer not null default 1000 check (lot_share_bps > 0),      -- hold: more than 10% of the products moved a lot
  any_share_bps integer not null default 3000 check (any_share_bps > 0),      -- hold: more than 30% moved at all
  middle_bps integer not null default 1000 check (middle_bps > 0),            -- hold: the middle product of the store moved by more than 10%
  missing_share_bps integer not null default 2000 check (missing_share_bps > 0), -- hold: more than 20% of the last full read is not in the file
  strange_share_bps integer not null default 4000 check (strange_share_bps > 0), -- hold: more than 40% of the file was never seen in this store
  min_products integer not null default 20 check (min_products > 0),          -- fewer products than this cannot speak for a store
  keep_hours integer not null default 72 check (keep_hours between 1 and 240) -- an undecided file is thrown away after so long: its prices are too old
);
insert into public.taager_file_limits(store_code) select code from public.stores;

alter table public.taager_sync_batches
  add column verdict text check (verdict in ('passed', 'held', 'accepted', 'thrown_away', 'replaced', 'expired')),
  add column checks jsonb not null default '{}'::jsonb,
  add column judged_at timestamptz,
  add column decided_by uuid;

/* The rows of a file that is not in yet. Emptied as they go in, or when the file is thrown away. */
create table public.taager_file_rows(
  batch_id uuid not null references public.taager_sync_batches(id) on delete cascade,
  sku text not null,
  known boolean not null,
  price_ratio real,   -- new minimum price / last good one
  moved real,         -- the largest move of price or cost, as a factor of 1 or more
  jumped boolean not null default false,
  row jsonb not null,
  primary key (batch_id, sku)
);

/* One product whose price jumped extremely: it keeps its last good price and is off sale until the owner confirms the new one, or a later file is normal again. */
create table public.taager_price_holds(
  market text not null references public.stores(code),
  sku text not null,
  batch_id uuid references public.taager_sync_batches(id) on delete set null,
  since timestamptz not null default now(),
  was_minor bigint,
  now_minor bigint,
  row jsonb not null,
  primary key (market, sku)
);
create trigger public_snapshot_mark_ins after insert on public.taager_price_holds referencing new table as new_rows for each statement execute function public.public_snapshot_mark('market');
create trigger public_snapshot_mark_del after delete on public.taager_price_holds referencing old table as old_rows for each statement execute function public.public_snapshot_mark('market');

alter table public.taager_file_limits enable row level security;
alter table public.taager_file_rows enable row level security;
alter table public.taager_price_holds enable row level security;
revoke all on public.taager_file_limits, public.taager_file_rows, public.taager_price_holds from public, anon, authenticated;

create function public.taager_file_held(p_store text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.taager_sync_batches b where b.market = p_store and b.verdict = 'held') $$;

/* How far one product moved from its last good figures. Null ratio: nothing to compare. A price that vanished counts as a jump. */
create function public.taager_row_move(p_store text, p_sku text, p_fin jsonb, p_detail jsonb, p_factor numeric, out known boolean, out price_ratio real, out moved real, out jumped boolean)
language plpgsql stable security definer set search_path = '' as $$
declare c record; d smallint := case when p_store in ('om', 'iq') then 3 else 2 end; a numeric; b numeric; m numeric := 1; v_deal numeric := 1;
begin
  select t.financials, t.detail, t.sale into c from public.taager_catalog t where t.market = p_store and t.sku = p_sku;
  known := found; jumped := false;
  if not found or c.financials is null then return; end if;
  a := public.taager_minor(c.financials->'price', d); b := public.taager_minor(p_fin->'price', d);
  if a is not null then
    if b is null then jumped := true; m := 1000; else price_ratio := (b / a)::real; m := greatest(m, b / a, a / b); end if; -- a price that vanished moved as far as one can
  end if;
  a := public.taager_minor(c.financials->'originalPrice', d); b := public.taager_minor(p_fin->'originalPrice', d);
  if a is not null then
    if b is null then jumped := true; m := 1000; else m := greatest(m, b / a, a / b); end if;
  end if;
  moved := m::real;
  -- The prices of several pieces, of a sale and of a second product: each against its own last figure, a new sale against the price.
  if c.financials is distinct from p_fin then
    select max(greatest((n->>'price_minor')::numeric / (o->>'price_minor')::numeric, (o->>'price_minor')::numeric / (n->>'price_minor')::numeric)) into a
      from jsonb_array_elements(public.taager_tiers(c.financials, d)) o join jsonb_array_elements(public.taager_tiers(p_fin, d)) n on n->'quantity' = o->'quantity';
    v_deal := greatest(v_deal, a);
  end if;
  if p_detail is not null then
    b := (public.taager_discount(p_detail, 'sale', d)->>'price_minor')::numeric; a := coalesce((c.sale->>'price_minor')::numeric, public.taager_minor(c.financials->'price', d));
    if a > 0 and b > 0 then v_deal := greatest(v_deal, a / b, case when c.sale is not null then b / a end); end if;
    a := (public.taager_discount(c.detail, 'second_placement', d)->>'price_minor')::numeric; b := (public.taager_discount(p_detail, 'second_placement', d)->>'price_minor')::numeric;
    if a > 0 and b > 0 then v_deal := greatest(v_deal, a / b, b / a); end if;
  end if;
  jumped := jumped or m >= p_factor or v_deal >= p_factor;
end $$;

/* What went straight into the catalogue before, unchanged except: no question who asks (its callers did), more rows at once, and held products stay as they are. */
alter function public.taager_import_rows(text, uuid, jsonb) rename to taager_import_put;
select pg_temp.swap('public.taager_import_put(text,uuid,jsonb)', $o$  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
$o$, '');
select pg_temp.swap('public.taager_import_put(text,uuid,jsonb)', $o$jsonb_array_length(p_rows) > 100 then
    raise exception 'rows_must_be_1_to_100'$o$, $n$jsonb_array_length(p_rows) > 1000 then
    raise exception 'rows_must_be_1_to_1000'$n$);
alter function public.taager_stock_rows(text, uuid, jsonb) rename to taager_stock_put;
select pg_temp.swap('public.taager_stock_put(text,uuid,jsonb)', $o$  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
$o$, '');
select pg_temp.swap('public.taager_stock_put(text,uuid,jsonb)', 'not between 1 and 500 then raise exception ''rows_must_be_1_to_500''', 'not between 1 and 1000 then raise exception ''rows_must_be_1_to_1000''');

/* A part of a file: checked for its form, measured against the last good figures, and kept waiting. */
create function public.taager_file_part(p_store text, p_batch uuid, p_rows jsonb, p_max integer) returns integer language plpgsql security definer set search_path = '' as $$
declare v public.taager_sync_batches; v_n integer; v_bad integer; v_factor numeric := (select l.jump_factor from public.taager_file_limits l where l.store_code = p_store);
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v from public.taager_sync_batches b where b.id = p_batch and b.market = p_store and b.completed_at is null and b.verdict is null for update;
  if not found then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and p_max then raise exception 'rows_must_be_1_to_%', p_max using errcode = '22023'; end if;
  select count(*) into v_bad from jsonb_array_elements(p_rows) r
   where coalesce(r->>'sku', '') !~ '^[A-Za-z0-9_-]{4,64}$'
      or case when v.source = 'taager-stock' then jsonb_typeof(r->'stock') is distinct from 'object' and r->'stock' is distinct from 'null'::jsonb or jsonb_typeof(r->'financials') is distinct from 'object'
              else coalesce(r->>'product_id', '') !~ '^[0-9]{1,12}$' or jsonb_typeof(r->'listing') is distinct from 'object'
                or (jsonb_typeof(r->'detail') = 'object' and coalesce(r->'detail'->>'country', v.country) <> v.country) end;
  if v_bad > 0 then raise exception 'invalid_rows: %', v_bad using errcode = '22023'; end if;
  insert into public.taager_file_rows as f (batch_id, sku, known, price_ratio, moved, jumped, row)
  select p_batch, q.r->>'sku', m.known, m.price_ratio, m.moved, m.jumped, q.r
    from (select distinct on (x->>'sku') x as r from jsonb_array_elements(p_rows) x) q
    cross join lateral public.taager_row_move(p_store, q.r->>'sku', case when v.source = 'taager-stock' then q.r->'financials' else q.r->'listing'->'financials' end, case when jsonb_typeof(q.r->'detail') = 'object' then q.r->'detail' end, v_factor) m
  on conflict (batch_id, sku) do update set known = excluded.known, price_ratio = excluded.price_ratio, moved = excluded.moved, jumped = excluded.jumped, row = excluded.row;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
create function public.taager_import_rows(p_store text, p_batch uuid, p_rows jsonb) returns integer language sql security definer set search_path = '' as $$ select public.taager_file_part(p_store, p_batch, p_rows, 100) $$;
create function public.taager_stock_rows(p_store text, p_batch uuid, p_rows jsonb) returns integer language sql security definer set search_path = '' as $$ select public.taager_file_part(p_store, p_batch, p_rows, 500) $$;

/* The whole file against the last good figures. Counts only, no price: this answer is shown and sent. */
create function public.taager_file_compare(p_store text, p_batch uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare b public.taager_sync_batches; l public.taager_file_limits; f record; v_full uuid; v_was integer; v_missing integer := 0; v_why text[] := '{}';
begin
  select * into b from public.taager_sync_batches x where x.id = p_batch and x.market = p_store;
  select * into l from public.taager_file_limits x where x.store_code = p_store;
  select count(*) as rows, count(*) filter (where r.known) as known, count(r.moved) as compared, count(*) filter (where r.moved > 1.0001) as moved, count(*) filter (where r.moved > 1 + l.lot_bps / 10000.0) as lot,
         count(*) filter (where r.jumped) as jumped, coalesce(percentile_cont(0.5) within group (order by r.price_ratio), 1)::numeric as middle into f from public.taager_file_rows r where r.batch_id = p_batch;
  if b.source <> 'taager-stock' then
    select x.id into v_full from public.taager_sync_batches x where x.market = p_store and x.is_full and x.completed_at is not null order by x.completed_at desc limit 1;
    select count(*), count(*) filter (where not exists (select 1 from public.taager_file_rows r where r.batch_id = p_batch and r.sku = t.sku)) into v_was, v_missing
      from public.taager_catalog t where t.market = p_store and t.seen_in_full_batch = v_full;
  end if;
  -- The first file of a store has nothing to be compared with.
  if exists (select 1 from public.taager_catalog t where t.market = p_store) then
    if b.finished_at is null then v_why := v_why || 'no_date'::text; end if;
    if f.rows >= l.min_products and (f.rows - f.known)::bigint * 10000 > f.rows::bigint * l.strange_share_bps then v_why := v_why || 'other_store'::text; end if;
    if (v_was >= l.min_products and v_missing::bigint * 10000 > v_was::bigint * l.missing_share_bps) or f.rows < b.listing_count * 0.98 then v_why := v_why || 'half_file'::text; end if;
    if f.compared >= l.min_products then
      if greatest(f.middle, 1 / nullif(f.middle, 0)) >= l.jump_factor then v_why := v_why || 'all_prices'::text;
      elsif greatest(f.middle, 1 / nullif(f.middle, 0)) > 1 + l.middle_bps / 10000.0 or f.lot::bigint * 10000 > f.compared::bigint * l.lot_share_bps or f.moved::bigint * 10000 > f.compared::bigint * l.any_share_bps then v_why := v_why || 'many_prices'::text; end if;
    end if;
  end if;
  return jsonb_build_object('why', to_jsonb(v_why), 'products', f.rows, 'known', f.known, 'compared', f.compared, 'moved', f.moved, 'moved_a_lot', f.lot, 'jumped', f.jumped,
    'middle', round(f.middle, 3), 'last_full', coalesce(v_was, 0), 'missing', v_missing, 'part', b.source = 'taager-stock');
end $$;

/* The message of a held file: what stands out, what it means, what to press. */
create function public.taager_file_words(p_checks jsonb) returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(case w
      when 'all_prices' then case when (p_checks->>'middle')::numeric >= 1 then 'The prices are about ' || trim_scale(round((p_checks->>'middle')::numeric, 1)) || ' times higher than in the last good sync.' else 'The prices are about ' || trim_scale(round(1 / nullif((p_checks->>'middle')::numeric, 0), 1)) || ' times lower than in the last good sync.' end || ' It looks like another currency.'
      when 'many_prices' then (p_checks->>'moved') || ' of ' || (p_checks->>'compared') || ' prices changed, ' || (p_checks->>'moved_a_lot') || ' of them by more than 10%.'
      when 'other_store' then ((p_checks->>'products')::integer - (p_checks->>'known')::integer) || ' of ' || (p_checks->>'products') || ' products were never in this store. It looks like the file of another store.'
      when 'half_file' then case when (p_checks->>'missing')::integer > 0 then (p_checks->>'missing') || ' of ' || (p_checks->>'last_full') || ' products are missing. It looks like half a file.' else 'Only a part of the file arrived.' end
      when 'no_date' then 'The file does not say when it was made.' end order by n), '{}')
    from jsonb_array_elements_text(p_checks->'why') with ordinality as x(w, n) $$;

/* Judged once. A held file tells the owner once; a newer one that is held too takes its place without a second message. */
create function public.taager_file_judge(p_store text, p_batch uuid) returns text language plpgsql security definer set search_path = '' as $$
declare b public.taager_sync_batches; v jsonb; v_told boolean; v_name text;
begin
  perform pg_advisory_xact_lock(hashtext('taager_file'), hashtext(p_store));
  select * into b from public.taager_sync_batches x where x.id = p_batch and x.market = p_store and x.completed_at is null for update;
  if not found then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  if b.verdict is not null then return b.verdict; end if;
  if not exists (select 1 from public.taager_file_rows r where r.batch_id = p_batch) then raise exception 'empty_file' using errcode = '22023'; end if;
  v := public.taager_file_compare(p_store, p_batch);
  if jsonb_array_length(v->'why') = 0 then
    -- A good file: an older held one has nothing to say any more.
    perform public.taager_file_close(x.id, 'replaced') from public.taager_sync_batches x where x.market = p_store and x.verdict = 'held';
    update public.taager_sync_batches set verdict = 'passed', checks = v, judged_at = clock_timestamp() where id = p_batch;
    return 'passed';
  end if;
  v_told := public.taager_file_held(p_store);
  if v_told and b.source = 'taager-stock' and exists (select 1 from public.taager_sync_batches x where x.market = p_store and x.verdict = 'held' and x.source <> 'taager-stock') then
    -- Prices and stock only: it never takes the place of the whole file that already waits.
    update public.taager_sync_batches set checks = v, judged_at = clock_timestamp() where id = p_batch;
    perform public.taager_file_close(p_batch, 'replaced');
    return 'held';
  end if;
  perform public.taager_file_close(x.id, 'replaced') from public.taager_sync_batches x where x.market = p_store and x.verdict = 'held';
  update public.taager_sync_batches set verdict = 'held', checks = v, judged_at = clock_timestamp(), handled_at = now(), reported_at = now() where id = p_batch;
  if not v_told then
    v_name := case p_store when 'sa' then 'Saudi Arabia' when 'ae' then 'the UAE' when 'om' then 'Oman' when 'eg' then 'Egypt' when 'iq' then 'Iraq' else upper(p_store) end;
    perform public.owner_channel_put(now(), 'ads_note', null, 'file_held:' || p_batch, jsonb_build_object('title', 'I stopped a Taager file for ' || v_name, 'lines', to_jsonb(public.taager_file_words(v)
      || array['', 'Nothing of it is used. The store keeps its last good prices and stock.', '', 'Open your owner page, Home, and choose "Accept" or "Throw away". Not sure? Throw it away and sync again.'])));
  end if;
  return 'held';
end $$;

/* The end of a file that is not used. */
create function public.taager_file_close(p_batch uuid, p_verdict text) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.taager_file_rows where batch_id = p_batch;
  update public.taager_sync_batches set verdict = p_verdict, handled_at = coalesce(handled_at, now()), reported_at = coalesce(reported_at, now()) where id = p_batch;
end $$;

/* The next rows of a good (or accepted) file go in. Answers how many still wait. */
create function public.taager_file_apply(p_store text, p_batch uuid, p_limit integer default 400) returns integer language plpgsql security definer set search_path = '' as $$
declare b public.taager_sync_batches; v_rows jsonb; v_good jsonb; v_all boolean; d smallint := case when p_store in ('om', 'iq') then 3 else 2 end;
begin
  select * into b from public.taager_sync_batches x where x.id = p_batch and x.market = p_store and x.completed_at is null and x.verdict in ('passed', 'accepted') for update;
  if not found then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  -- Every price moved the same way and the owner said it is right: then no single product is strange.
  v_all := b.verdict = 'accepted' and coalesce(b.checks->'why' ? 'all_prices', false);
  with x as (select r.sku from public.taager_file_rows r where r.batch_id = p_batch order by r.sku limit p_limit), g as (delete from public.taager_file_rows r using x where r.batch_id = p_batch and r.sku = x.sku returning r.*)
  select jsonb_agg(jsonb_build_object('sku', g.sku, 'jumped', g.jumped and not v_all, 'row', g.row)) into v_rows from g;
  if v_rows is not null then
    insert into public.taager_price_holds as h (market, sku, batch_id, was_minor, now_minor, row)
    select p_store, x->>'sku', p_batch, public.taager_minor(t.financials->'price', d), public.taager_minor(coalesce(x->'row'->'listing'->'financials', x->'row'->'financials')->'price', d), x->'row'
      from jsonb_array_elements(v_rows) x join public.taager_catalog t on (t.market, t.sku) = (p_store, x->>'sku') where (x->>'jumped')::boolean
    on conflict (market, sku) do update set batch_id = excluded.batch_id, was_minor = excluded.was_minor, now_minor = excluded.now_minor, row = excluded.row;
    delete from public.taager_price_holds h using jsonb_array_elements(v_rows) x where h.market = p_store and h.sku = x->>'sku' and not (x->>'jumped')::boolean;
    -- Seen at Taager, so not gone; every figure stays the last good one.
    if b.source <> 'taager-stock' then
      update public.taager_catalog t set batch_id = p_batch, seen_in_full_batch = case when b.is_full then p_batch else t.seen_in_full_batch end from jsonb_array_elements(v_rows) x where t.market = p_store and t.sku = x->>'sku' and (x->>'jumped')::boolean;
    end if;
    select jsonb_agg(x->'row') into v_good from jsonb_array_elements(v_rows) x where not (x->>'jumped')::boolean;
    if v_good is not null then
      if b.source = 'taager-stock' then perform public.taager_stock_put(p_store, p_batch, v_good); else perform public.taager_import_put(p_store, p_batch, v_good); end if;
    end if;
    update public.taager_sync_batches set judged_at = clock_timestamp() where id = p_batch;
  end if;
  return (select count(*) from public.taager_file_rows r where r.batch_id = p_batch);
end $$;

/* The bookmark's page asks after the last part, and goes on asking until nothing waits. */
create function public.taager_import_go(p_store text, p_batch uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v text; b public.taager_sync_batches;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  v := public.taager_file_judge(p_store, p_batch);
  if v in ('passed', 'accepted') then return jsonb_build_object('verdict', v, 'left', public.taager_file_apply(p_store, p_batch)); end if;
  select * into b from public.taager_sync_batches x where x.id = p_batch;
  return jsonb_build_object('verdict', 'held', 'left', 0, 'words', to_jsonb(public.taager_file_words(b.checks)));
end $$;

/* The ends of an import, as they were; before them everything of the file is in. */
alter function public.taager_import_finish(text, uuid) rename to taager_import_end;
select pg_temp.swap('public.taager_import_end(text,uuid)', $o$  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
$o$, '');
select pg_temp.swap('public.taager_import_end(text,uuid)', $o$  return public.taager_catalog_summary(p_store);
$o$, $n$  delete from public.taager_price_holds h where v_full and h.market = p_store and h.batch_id is distinct from p_batch; -- Taager no longer has it: hidden for that reason
  return '{}'::jsonb;
$n$);
alter function public.taager_stock_finish(text, uuid) rename to taager_stock_end;
select pg_temp.swap('public.taager_stock_end(text,uuid)', $o$  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
$o$, '');

create function public.taager_file_finish(p_store text, p_batch uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v text := public.taager_file_judge(p_store, p_batch); v_stock boolean := (select b.source = 'taager-stock' from public.taager_sync_batches b where b.id = p_batch); v_new integer;
begin
  -- An answer, not an error: an error would take the verdict and the message back with it.
  if v not in ('passed', 'accepted') then return jsonb_build_object('held', true, 'words', (select to_jsonb(public.taager_file_words(b.checks)) from public.taager_sync_batches b where b.id = p_batch)); end if;
  -- One that waited (for the owner, or for the clock) is looked after like any other from here on.
  update public.taager_sync_batches set handled_at = null, reported_at = null, after = after - 'broken_off' where id = p_batch;
  while public.taager_file_apply(p_store, p_batch, 1000) > 0 loop end loop;
  select count(*) into v_new from public.taager_price_holds h join public.taager_sync_batches b on b.id = p_batch where h.market = p_store and h.batch_id = p_batch and h.since >= b.imported_at
     and exists (select 1 from public.brain_listings l where l.store_code = p_store and l.sku = h.sku and l.paused is null);
  if v_new > 0 then
    perform public.owner_channel_put(now(), 'ads_note', p_store, 'price_jump:' || p_batch, jsonb_build_object('title', 'A price at Taager jumped', 'lines', jsonb_build_array(
      case v_new when 1 then '1 product on sale' else v_new || ' products on sale' end || ' changed far more than prices usually do. I took ' || case v_new when 1 then 'it' else 'them' end || ' off sale and kept the old price.', '', 'Open your owner page, Home: is the new price right? It also comes back by itself when a later sync shows a normal price.')));
  end if;
  return case when v_stock then public.taager_stock_end(p_store, p_batch) else public.taager_import_end(p_store, p_batch) end;
end $$;
create function public.taager_import_finish(p_store text, p_batch uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j jsonb;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  j := public.taager_file_finish(p_store, p_batch);
  return case when j ? 'held' then j else public.taager_catalog_summary(p_store) end;
end $$;
create function public.taager_stock_finish(p_store text, p_batch uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.taager_file_finish(p_store, p_batch);
end $$;

/* The same file again while it waits, or after it was thrown away: quiet, nothing happens. */
select pg_temp.swap('public.taager_import_begin(text,jsonb)', $o$  insert into public.taager_sync_batches (market,$o$, $n$  if exists (select 1 from public.taager_sync_batches s where s.market = p_store and s.verdict in ('held', 'thrown_away', 'expired', 'replaced')
              and s.started_at = nullif(p_meta->>'started_at', '')::timestamptz and s.finished_at = nullif(p_meta->>'finished_at', '')::timestamptz) then
    raise exception 'file_stopped_before' using errcode = '22023';
  end if;
  insert into public.taager_sync_batches (market,$n$);

/* The other parts of a file (lists, categories, pages, places) wait with it. */
do $$ declare f text; begin
  foreach f in array array['public.taager_sections_import(text,jsonb)', 'public.taager_categories_import(text,jsonb)', 'public.taager_places_import(text,jsonb)', 'public.taager_pages_import(text,jsonb,jsonb)'] loop
    perform pg_temp.swap(f, $o$  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
$o$, $n$  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if public.taager_file_held(p_store) then raise exception 'file_held' using errcode = '22023'; end if;
$n$);
  end loop;
end $$;

/* Every minute, from the clock that looks after a sync: an accepted file whose page was closed goes on, old ones are cleared away. */
create function public.taager_file_tick(p_now timestamptz) returns integer language plpgsql security definer set search_path = '' as $$
declare b record; n integer := 0;
begin
  perform public.taager_file_close(x.id, 'expired') from public.taager_sync_batches x join public.taager_file_limits l on l.store_code = x.market where x.verdict = 'held' and x.judged_at < p_now - make_interval(hours => l.keep_hours);
  delete from public.taager_file_rows r using public.taager_sync_batches x where x.id = r.batch_id and x.verdict is null and x.imported_at < p_now - interval '2 hours';
  for b in select x.id, x.market from public.taager_sync_batches x where x.verdict in ('passed', 'accepted') and x.completed_at is null and x.judged_at < p_now - interval '2 minutes' order by x.judged_at limit 1 loop
    begin
      perform public.taager_file_finish(b.market, b.id); n := n + 1;
    exception when others then
      -- Tried again in two minutes; the other work of this clock goes on.
      raise warning 'taager file % of %: %', b.id, b.market, sqlerrm;
      update public.taager_sync_batches set judged_at = p_now where id = b.id;
    end;
  end loop;
  return n;
end $$;
select pg_temp.swap('public.taager_after_sync_tick(timestamptz)', $o$begin
  if not exists (select 1 from public.taager_sync_batches where handled_at is null or reported_at is null) then$o$, $n$begin
  if not (t >= time '03:10' and t <= time '04:06') then perform public.taager_file_tick(p_now); end if;
  if not exists (select 1 from public.taager_sync_batches where handled_at is null or reported_at is null) then$n$);

/* What waits for the owner, for /admin. The two prices are Taager's lowest prices: signed in only. */
create function public.owner_held_files() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'files', coalesce((select jsonb_agg(jsonb_build_object('store', b.market, 'batch', b.id, 'at', b.judged_at, 'ends_at', b.judged_at + make_interval(hours => l.keep_hours), 'words', to_jsonb(public.taager_file_words(b.checks))) order by b.judged_at)
       from public.taager_sync_batches b join public.taager_file_limits l on l.store_code = b.market where b.verdict = 'held'), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(jsonb_build_object('store', h.market, 'sku', h.sku, 'title', cl.title, 'since', h.since, 'was_minor', h.was_minor, 'now_minor', h.now_minor) order by h.since, h.sku)
       from public.taager_price_holds h join public.brain_listings l on (l.store_code, l.sku) = (h.market, h.sku) and l.paused is null join public.country_listings cl on (cl.store_code, cl.id) = (l.store_code, l.listing_id)), '[]'::jsonb));
end $$;

create function public.owner_file_decide(p_store text, p_batch uuid, p_accept boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare b public.taager_sync_batches;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('taager_file'), hashtext(p_store));
  select * into b from public.taager_sync_batches x where x.id = p_batch and x.market = p_store for update;
  if not found then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  if b.verdict is distinct from 'held' then return jsonb_build_object('result', b.verdict); end if;
  if not p_accept then
    perform public.taager_file_close(p_batch, 'thrown_away');
  else
    -- A newer good file came first, or its figures are older than what the store has.
    if exists (select 1 from public.taager_sync_batches s where s.market = p_store and s.completed_at is not null and s.finished_at > b.finished_at and s.finished_at <= now() + interval '10 minutes') then
      perform public.taager_file_close(p_batch, 'replaced'); return jsonb_build_object('result', 'replaced'); end if;
    update public.taager_sync_batches set verdict = 'accepted', handled_at = null, reported_at = null, imported_at = clock_timestamp(), judged_at = clock_timestamp() where id = p_batch;
  end if;
  update public.taager_sync_batches set decided_by = auth.uid() where id = p_batch;
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, 'Taager file', case when p_accept then 'accepted' else 'thrown away' end);
  return jsonb_build_object('result', case when p_accept then 'accepted' else 'thrown_away' end);
end $$;

/* "The new price is right": the row goes in, and the work after a sync prices the product again. */
create function public.owner_price_hold_accept(p_store text, p_sku text) returns boolean language plpgsql security definer set search_path = '' as $$
declare h public.taager_price_holds; b public.taager_sync_batches; v_new uuid;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.taager_price_holds x where x.market = p_store and x.sku = p_sku returning * into h;
  if not found then return false; end if;
  select * into b from public.taager_sync_batches x where x.id = h.batch_id;
  -- One row of the same file, as a small import of its own: never a full read, never news.
  insert into public.taager_sync_batches(market, country, source, started_at, finished_at, listing_count, verdict, judged_at, decided_by, reported_at)
  select p_store, case p_store when 'sa' then 'SAU' when 'ae' then 'ARE' when 'om' then 'OMN' when 'eg' then 'EGY' else 'IRQ' end, case when h.row ? 'listing' then 'price-confirmed' else 'taager-stock' end, b.started_at, coalesce(b.finished_at, h.since), 1, 'accepted', clock_timestamp(), auth.uid(), now() returning id into v_new;
  if h.row ? 'listing' then perform public.taager_import_put(p_store, v_new, jsonb_build_array(h.row)); else perform public.taager_stock_put(p_store, v_new, jsonb_build_array(h.row)); end if;
  update public.taager_sync_batches set completed_at = clock_timestamp() where id = v_new;
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, 'Taager price confirmed', p_sku);
  return true;
end $$;

/* Off sale while its price waits. */
select pg_temp.swap('public.brain_listing_state_base(text)', $o$      when t.synced_at < now() - make_interval(hours => bs.stock_max_age_hours) and$o$, $n$      when exists (select 1 from public.taager_price_holds ph where ph.market = b.store_code and ph.sku = b.sku) then 'price_to_confirm'
      when t.synced_at < now() - make_interval(hours => bs.stock_max_age_hours) and$n$);

select pg_temp.swap(p.oid::regprocedure::text, $o$'few_left_old_sync', 'stock_closed', $o$, $n$'few_left_old_sync', 'stock_closed', 'price_to_confirm', $n$) from pg_proc p where p.proname = 'woo_site_apply' and p.pronamespace = 'public'::regnamespace;
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $o$l.hidden_reason in ('in_family', 'few_left_old_sync', 'stock_closed');$o$, $n$l.hidden_reason in ('in_family', 'few_left_old_sync', 'stock_closed', 'price_to_confirm');$n$);
/* A good file that is still going in is finished by its own clock, not given up after half an hour. */
select pg_temp.swap('public.taager_after_sync_take(timestamptz)', $o$handled_at is null and rows_received = 0 and imported_at$o$, $n$handled_at is null and rows_received = 0 and verdict is null and imported_at$n$);

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('taager_file_held', 'taager_row_move', 'taager_import_put', 'taager_stock_put', 'taager_file_part', 'taager_file_compare', 'taager_file_words',
      'taager_file_judge', 'taager_file_close', 'taager_file_apply', 'taager_import_end', 'taager_stock_end', 'taager_file_finish', 'taager_file_tick', 'taager_import_rows', 'taager_stock_rows', 'taager_import_go', 'taager_import_finish', 'taager_stock_finish',
      'owner_held_files', 'owner_file_decide', 'owner_price_hold_accept') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.taager_import_rows(text, uuid, jsonb), public.taager_stock_rows(text, uuid, jsonb), public.taager_import_go(text, uuid), public.taager_import_finish(text, uuid), public.taager_stock_finish(text, uuid),
  public.owner_held_files(), public.owner_file_decide(text, uuid, boolean), public.owner_price_hold_accept(text, text) to authenticated;
