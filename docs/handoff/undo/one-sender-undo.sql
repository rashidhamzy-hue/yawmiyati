-- Takes back 20270130110000_one_sender.sql: the limits per sender, the function that only answered with an error, and the source sections of three products.
CREATE OR REPLACE FUNCTION public.customer_message_save(p_store text, p_id uuid, p_message text, p_contact text, p_contact_kind text, p_order text, p_topic text, p_caller_hash text, p_contact_hash text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_most boolean; v_quiet boolean;
begin
  if not public.public_customer_form() or not exists (select 1 from public.stores s where s.code = p_store) then return 'off'; end if;
  -- One at a time, so that a burst cannot pass the limits.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('customer_message', 0));
  if exists (select 1 from public.customer_messages m where m.id = p_id)
     or exists (select 1 from public.customer_messages m where m.contact_hash = p_contact_hash and m.message = p_message and m.store_code = p_store and m.created_at > now() - interval '1 day') then return 'saved'; end if;
  -- One connection can be a whole mobile network: over its usual number a message is kept, only quietly. Quiet ones never use up the store's share.
  select bool_or(c.n >= l.most), bool_or(case when c.key = 'store_day' then c.loud >= l.usual else c.n >= l.usual end) into v_most, v_quiet from public.message_limits l join (
    select 'person_day' as key, count(*) as n, 0::bigint as loud from public.customer_messages m where m.contact_hash = p_contact_hash and m.created_at > now() - interval '1 day'
    union all select 'connection_hour', count(*), 0 from public.customer_messages m where m.caller_hash = p_caller_hash and m.created_at > now() - interval '1 hour'
    union all select 'connection_day', count(*), 0 from public.customer_messages m where m.caller_hash = p_caller_hash and m.created_at > now() - interval '1 day'
    union all select 'store_day', count(*), count(*) filter (where not m.quiet) from public.customer_messages m where m.store_code = p_store and m.created_at > now() - interval '1 day') c on c.key = l.key;
  if v_most then return 'limited'; end if;
  insert into public.customer_messages(id, store_code, message, contact, contact_kind, order_number, topic, caller_hash, contact_hash, quiet) values (p_id, p_store, p_message, p_contact, p_contact_kind, p_order, p_topic, p_caller_hash, p_contact_hash, v_quiet);
  return 'saved';
end $function$
;
CREATE OR REPLACE FUNCTION public.public_helper_note(p_store text, p_kind text, p_words text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_words text; v_norm text; v_week date := date_trunc('week', now() at time zone 'UTC')::date; v_day date := (now() at time zone 'UTC')::date; h public.helper_learning%rowtype;
begin
  if p_store is null or p_store not in ('sa','ae','om','eg','iq') or p_kind is null or p_kind not in ('question','product') or length(coalesce(p_words, '')) > 400 then return 'no'; end if;
  if not exists (select 1 from public.helper_learning l where l.only_row and l.switched_on) then return 'off'; end if;
  v_words := btrim(regexp_replace(p_words, '[[:cntrl:][:space:]\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]+', ' ', 'g'));
  v_norm := public.helper_norm(v_words);
  if length(v_words) not between 2 and 160 or length(v_norm) < 2 or v_words ~ '[<>{}@]|https?:|www\.' or regexp_replace(v_words, '[^0-9٠-٩۰-۹]', '', 'g') ~ '^.{5,}$' then return 'no'; end if;
  update public.helper_learning l set notes = case when l.day = v_day then l.notes + 1 else 1 end, day = v_day where l.only_row and (l.day is distinct from v_day or l.notes < coalesce(l.day_most, 0));
  if not found then return 'full'; end if;
  update public.helper_asked a set times = a.times + 1 where a.store_code = p_store and a.week = v_week and a.kind = p_kind and a.norm = v_norm;
  if found then return 'ok'; end if;
  if (select count(*) from public.helper_asked a where a.store_code = p_store and a.week = v_week) >= (select coalesce(l.week_lines, 0) from public.helper_learning l where l.only_row) then return 'full'; end if;
  insert into public.helper_asked(store_code, week, kind, norm, words) values (p_store, v_week, p_kind, v_norm, v_words)
    on conflict (store_code, week, kind, norm) do update set times = public.helper_asked.times + 1;
  return 'ok';
end $function$
;
drop function public.helper_sender_ok(date);
drop table public.helper_senders;
alter table public.helper_learning drop column sender_most, drop column sender_salt;
CREATE OR REPLACE FUNCTION public.dashboard_customer_orders(p_store text, p_customer uuid, p_limit integer DEFAULT 50)
 RETURNS TABLE(order_id uuid, order_status text, total_minor text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not exists(select 1 from public.dashboard_members m where m.user_id=auth.uid() and m.store_code=p_store) then
 raise exception using errcode='42501',message='Access denied';
 end if;
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid limit'; end if;
 return query select o.id,o.status,o.total_minor::text,o.created_at from public.orders o
 where o.store_code=p_store and o.customer_id=p_customer order by o.created_at desc,o.id limit p_limit;
end $function$
;
revoke all on function public.dashboard_customer_orders(text, uuid, integer) from public, anon, service_role;
grant execute on function public.dashboard_customer_orders(text, uuid, integer) to authenticated;
update public.brain_product_analysis a set content = jsonb_set(a.content, '{category}', '"home"') from public.brain_listings b
 where (b.store_code, b.taager_product_id) in (('iq', 20861), ('iq', 20798), ('om', 21245)) and (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id);
