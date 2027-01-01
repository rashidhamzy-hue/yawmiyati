-- Customers and risk, complete (owner, 1 Jan 2027, session M7; docs/handoff/MASTER-AGENT.md, "Customers and risk"). One answer for one phone number:
--   normal   nothing is held for her history.
--   watch    one refused parcel that no later delivery cleared, or her last two orders both ended because nobody answered Taager's calls:
--            the next order waits for the owner's tap, with the reason.
--   blocked  two refused parcels within 90 days of each other, or a false order (the owner cancelled a held one) and a refused parcel:
--            a polite refusal, and the message form. It ends after 180 days, or when the owner lets her order again.
-- Never by internet address, device, region, gender or age. A return and a single missed call are never a reason.
-- Taken back by docs/handoff/undo/customer-standing-undo.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text, p_times integer default 1) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> p_times then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

create function public.customer_standing(p_phone_hash text, p_now timestamptz default now()) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_from timestamptz; v_until timestamptz; v_false timestamptz; v_refused timestamptz; v_done timestamptz; v_last text[];
begin
  if p_phone_hash is null then return '{"standing": "normal"}'; end if;
  select greatest(p_now - interval '180 days', coalesce((select r.unblocked_at from public.customer_risk r where r.phone_hash = p_phone_hash), '-infinity')) into v_from;
  -- Two refused parcels within 90 days of each other: 180 days from the second one.
  select max(x.at) + interval '180 days' into v_until from (select e.at, lag(e.at) over (order by e.at) as before
      from (select coalesce(o.closed_at, o.modified_at) as at from public.order_tracking o where o.phone_hash = p_phone_hash and o.status = 'refused') e
     where e.at > v_from - interval '90 days' and e.at > coalesce((select r.unblocked_at from public.customer_risk r where r.phone_hash = p_phone_hash), '-infinity')) x
   where x.at > v_from and x.before >= x.at - interval '90 days';
  if v_until > p_now then return jsonb_build_object('standing', 'blocked', 'reason', 'refused_twice', 'until', v_until); end if;
  select max(coalesce(o.closed_at, o.modified_at)) filter (where o.status = 'refused'), max(coalesce(o.closed_at, o.modified_at)) filter (where o.status = 'delivered')
    into v_refused, v_done from public.order_tracking o where o.phone_hash = p_phone_hash and coalesce(o.closed_at, o.modified_at) > v_from;
  -- A false order is one that looked false and that the owner cancelled. An order that only waited for a quiet opening, the day's limit or her own history is none.
  select max(q.decided_at) into v_false from public.order_quality_queue q where q.phone_hash = p_phone_hash and q.status = 'cancelled' and q.decided_by is not null and q.decided_at > v_from
     and exists (select 1 from unnest(q.reasons) r where r not in ('first_order', 'day_cap', 'refused_before', 'no_answer_before', 'large_order', 'very_large_order'));
  if v_false is not null and v_refused is not null then return jsonb_build_object('standing', 'blocked', 'reason', 'false_and_refused', 'until', least(v_false, v_refused) + interval '180 days'); end if;
  if v_refused is not null and (v_done is null or v_done < v_refused) then return jsonb_build_object('standing', 'watch', 'reason', 'refused_before', 'since', v_refused); end if;
  select array_agg(x.status) into v_last from (select o.status from public.order_tracking o where o.phone_hash = p_phone_hash and o.status in ('unreachable', 'delivered', 'returned', 'refused', 'cancelled')
     and coalesce(o.closed_at, o.modified_at) > v_from order by coalesce(o.closed_at, o.modified_at) desc, o.placed_at desc limit 2) x;
  if v_last = array['unreachable', 'unreachable'] then return jsonb_build_object('standing', 'watch', 'reason', 'no_answer_before'); end if;
  return '{"standing": "normal"}';
end $$;
revoke all on function public.customer_standing(text, timestamptz) from public, anon, authenticated;
grant execute on function public.customer_standing(text, timestamptz) to service_role;
comment on function public.customer_standing(text, timestamptz) is 'normal, watch or blocked for one phone number (sealed), with the reason. Only her own orders count: never an address on the internet, a device, a region, a gender or an age.';

select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', 'v_busy boolean := false;', 'v_busy boolean := false; v_standing jsonb := public.customer_standing(p_phone_hash);');
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $a$  if v_refused >= 2 then return jsonb_build_object('action', 'refuse', 'reasons', '["refused_twice"]'::jsonb, 'undelivered_90d', v_refused); end if;$a$,
  $b$  if v_standing->>'standing' = 'blocked' then return jsonb_build_object('action', 'refuse', 'reasons', jsonb_build_array(v_standing->>'reason'), 'undelivered_90d', v_refused); end if;$b$);
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $a$  if v_refused = 1 and not exists (select 1 from public.order_tracking o where o.phone_hash = p_phone_hash and o.status = 'delivered'
       and coalesce(o.closed_at, o.modified_at) > (select max(coalesce(x.closed_at, x.modified_at)) from public.order_tracking x where x.phone_hash = p_phone_hash and x.status = 'refused')) then
    v_signs := v_signs || 'refused_before'::text; v_points := v_points + medium; end if;
  select count(*) filter (where o.status = 'unreachable') into v_n from public.order_tracking o where o.phone_hash = p_phone_hash and coalesce(o.closed_at, o.modified_at) > v_since;
  if v_n >= 2 then v_signs := v_signs || 'no_answer_before'::text; v_points := v_points + weak; end if;$a$,
  $b$  -- On watch, the next order waits for the owner whatever else it looks like.
  if v_standing->>'reason' = 'refused_before' then v_signs := v_signs || 'refused_before'::text; v_points := v_points + strong; end if;
  if v_standing->>'reason' = 'no_answer_before' then v_signs := v_signs || 'no_answer_before'::text; v_points := v_points + strong; end if;$b$);
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $a$array['refused_before', 'cancelled_before',$a$, $b$array['refused_before', 'no_answer_before', 'cancelled_before',$b$);
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $a$case when v_false >= (r->>'refuse_at')::integer then 'refuse' when v_points >= (r->>'hold_at')::integer then$a$,
  $b$case when v_false >= (r->>'refuse_at')::integer then 'refuse' when v_standing->>'standing' = 'watch' or v_points >= (r->>'hold_at')::integer then$b$);

-- The owner's two pages say the same: who is on watch, who is blocked, and until when.
select pg_temp.swap('public.brain_order_quality(text)', $a$select left(o.phone_hash, 8) as customer, o.phone_hash as key, public.customer_undelivered(o.phone_hash) as undelivered_90d,$a$,
  $b$select left(o.phone_hash, 8) as customer, o.phone_hash as key, public.customer_undelivered(o.phone_hash) as undelivered_90d, public.customer_standing(o.phone_hash) as standing,$b$);
select pg_temp.swap('public.brain_order_quality(text)', $a$o.status in ('refused', 'delivered')
         group by o.phone_hash having public.customer_undelivered(o.phone_hash) >= 1 limit 500)$a$,
  $b$o.status in ('refused', 'delivered', 'unreachable')
         group by o.phone_hash having bool_or(o.status <> 'delivered') and public.customer_standing(o.phone_hash)->>'standing' <> 'normal' limit 500)$b$);
select pg_temp.swap('public.owner_customer(text, text, text)', $a$'refused_90d', public.customer_undelivered(v_hash),$a$, $b$'refused_90d', public.customer_undelivered(v_hash), 'standing', public.customer_standing(v_hash),$b$);
