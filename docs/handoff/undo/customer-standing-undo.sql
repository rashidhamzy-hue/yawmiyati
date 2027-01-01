-- Orders judged by the history of a phone number as before 1 January 2027 (session M7). Undoes supabase/migrations/20270203090000_customer_standing.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text, p_times integer default 1) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> p_times then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.owner_customer(text, text, text)', $n$'refused_90d', public.customer_undelivered(v_hash), 'standing', public.customer_standing(v_hash),$n$,
  $o$'refused_90d', public.customer_undelivered(v_hash),$o$);
select pg_temp.swap('public.brain_order_quality(text)', $n$o.status in ('refused', 'delivered', 'unreachable')
         group by o.phone_hash having bool_or(o.status <> 'delivered') and public.customer_standing(o.phone_hash)->>'standing' <> 'normal' limit 500)$n$,
  $o$o.status in ('refused', 'delivered')
         group by o.phone_hash having public.customer_undelivered(o.phone_hash) >= 1 limit 500)$o$);
select pg_temp.swap('public.brain_order_quality(text)', $n$select left(o.phone_hash, 8) as customer, o.phone_hash as key, public.customer_undelivered(o.phone_hash) as undelivered_90d, public.customer_standing(o.phone_hash) as standing,$n$,
  $o$select left(o.phone_hash, 8) as customer, o.phone_hash as key, public.customer_undelivered(o.phone_hash) as undelivered_90d,$o$);
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $n$case when v_false >= (r->>'refuse_at')::integer then 'refuse' when v_standing->>'standing' = 'watch' or v_points >= (r->>'hold_at')::integer then$n$,
  $o$case when v_false >= (r->>'refuse_at')::integer then 'refuse' when v_points >= (r->>'hold_at')::integer then$o$);
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $n$array['refused_before', 'no_answer_before', 'cancelled_before',$n$,
  $o$array['refused_before', 'cancelled_before',$o$);
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $n$  -- On watch, the next order waits for the owner whatever else it looks like.
  if v_standing->>'reason' = 'refused_before' then v_signs := v_signs || 'refused_before'::text; v_points := v_points + strong; end if;
  if v_standing->>'reason' = 'no_answer_before' then v_signs := v_signs || 'no_answer_before'::text; v_points := v_points + strong; end if;$n$,
  $o$  if v_refused = 1 and not exists (select 1 from public.order_tracking o where o.phone_hash = p_phone_hash and o.status = 'delivered'
       and coalesce(o.closed_at, o.modified_at) > (select max(coalesce(x.closed_at, x.modified_at)) from public.order_tracking x where x.phone_hash = p_phone_hash and x.status = 'refused')) then
    v_signs := v_signs || 'refused_before'::text; v_points := v_points + medium; end if;
  select count(*) filter (where o.status = 'unreachable') into v_n from public.order_tracking o where o.phone_hash = p_phone_hash and coalesce(o.closed_at, o.modified_at) > v_since;
  if v_n >= 2 then v_signs := v_signs || 'no_answer_before'::text; v_points := v_points + weak; end if;$o$);
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $n$  if v_standing->>'standing' = 'blocked' then return jsonb_build_object('action', 'refuse', 'reasons', jsonb_build_array(v_standing->>'reason'), 'undelivered_90d', v_refused); end if;$n$,
  $o$  if v_refused >= 2 then return jsonb_build_object('action', 'refuse', 'reasons', '["refused_twice"]'::jsonb, 'undelivered_90d', v_refused); end if;$o$);
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $n$v_busy boolean := false; v_standing jsonb := public.customer_standing(p_phone_hash);$n$,
  $o$v_busy boolean := false;$o$);
drop function public.customer_standing(text, timestamptz);
