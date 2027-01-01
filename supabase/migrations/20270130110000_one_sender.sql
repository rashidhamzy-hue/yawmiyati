-- One sender cannot use up what is meant for everybody, and three small repairs (session M1, 1 Jan 2027; docs/handoff/MESSAGE-LIMITS.md).
-- 1. Message form: however much one connection writes, it uses at most its own usual number of the store's day.
-- 2. The helper's weekly lists: one connection can note only a small share of a day. Above it its words are dropped without a word; the answer she gets is
--    the same. What is kept for the count is a mark made with a secret of that day; both are gone the next day, and no note is linked to a mark.
-- 3. dashboard_customer_orders read a column the table never got back and answered with an error since; nothing calls it: gone.
-- 4. Three products (two in Iraq, one in Oman) whose source page named another section than the confirmed one.
-- 5. The traffic of 29 December to 1 January as Supabase's own page says it, in place of our far too high guess.
-- Undo: docs/handoff/undo/one-sender-undo.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

select pg_temp.swap('public.customer_message_save(text,uuid,text,text,text,text,text,text,text)',
 $o$select 'store_day', count(*), count(*) filter (where not m.quiet) from public.customer_messages m where m.store_code = p_store and m.created_at > now() - interval '1 day')$o$,
 $n$select 'store_day', coalesce(sum(least(y.n, (select d.usual from public.message_limits d where d.key = 'connection_day'))), 0)::bigint, coalesce(sum(y.loud), 0)::bigint
      from (select count(*) as n, count(*) filter (where not m.quiet) as loud from public.customer_messages m where m.store_code = p_store and m.created_at > now() - interval '1 day' group by m.caller_hash) y)$n$);

-- The figures are chosen here by chance and stand only in the database, like the day's own limit.
alter table public.helper_learning add column sender_most integer check (sender_most > 0), add column sender_salt text;
update public.helper_learning set sender_most = 12 + floor(random() * 14)::integer where only_row;
create table public.helper_senders (day date not null, mark text not null, notes integer not null default 1, primary key (day, mark));
alter table public.helper_senders enable row level security;
revoke all on public.helper_senders from public, anon, authenticated;

create function public.helper_sender_ok(p_day date) returns boolean language plpgsql security definer set search_path = '' as $$
declare h jsonb; a text; v_mark text; v_most integer; v_salt text; n integer;
begin
  begin h := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then h := null; end;
  a := btrim(split_part(coalesce(nullif(h->>'cf-connecting-ip', ''), nullif(h->>'x-real-ip', ''), h->>'x-forwarded-for', ''), ',', 1));
  -- A household's whole IPv6 block is one connection: a phone changes the rest by itself.
  begin a := case when family(a::inet) = 6 then network(set_masklen(a::inet, 64))::text else host(a::inet) end; exception when others then a := 'unknown'; end;
  if exists (select 1 from public.helper_senders s where s.day <> p_day) or exists (select 1 from public.helper_learning l where l.only_row and l.sender_salt is null) then
    delete from public.helper_senders s where s.day <> p_day;
    update public.helper_learning l set sender_salt = gen_random_uuid()::text || gen_random_uuid()::text where l.only_row; end if;
  select l.sender_most, l.sender_salt into v_most, v_salt from public.helper_learning l where l.only_row;
  v_mark := encode(sha256(convert_to(v_salt || '|' || a, 'UTF8')), 'hex');
  insert into public.helper_senders as s (day, mark) values (p_day, v_mark) on conflict (day, mark) do update set notes = s.notes + 1 returning s.notes into n;
  return n <= coalesce(v_most, 0);
end $$;
revoke all on function public.helper_sender_ok(date) from public, anon, authenticated;
select pg_temp.swap('public.public_helper_note(text,text,text)', $o$  update public.helper_learning l set notes = case$o$, $n$  if not public.helper_sender_ok(v_day) then return 'full'; end if;
  update public.helper_learning l set notes = case$n$);

drop function public.dashboard_customer_orders(text, uuid, integer);

update public.brain_product_analysis a set content = jsonb_set(a.content, '{category}', to_jsonb(b.category)) from public.brain_listings b
 where (b.store_code, b.taager_product_id) in (('iq', 20861), ('iq', 20798), ('om', 21245)) and b.extras->>'section_ok' = b.category
   and (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id) and a.content->>'category' is distinct from b.category;

update public.watch_usage_days set used = 610 where item = 'traffic' and day = date '2027-01-01' and used > 2000;
update public.watch_usage set used = 610 where item = 'traffic' and used > 2000;
drop function pg_temp.swap(text, text, text);
