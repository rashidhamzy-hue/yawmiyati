do $$ begin if to_regprocedure('public.order_send_tick(timestamptz)') is not null then raise exception 'undo order-send-again first'; end if; end $$;
-- UNDO of supabase/migrations/20270111090000_order_safe_copy.sql (docs/handoff/ORDER-NEVER-LOST.md). Not a migration: to use it, copy it to
-- supabase/migrations/ under a new time and apply it with Staging SQL, AFTER the order code before the change is deployed again (the new code asks
-- order_begin_safe). It deletes the encrypted boxes that are still there; the orders themselves stay. To stop it without an undo, use the switch.
-- Tested by scripts/undo-test.sh: afterwards every function equals the one before the change.
create function pg_temp.swap(p_fn text, p_now text, p_back text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_back);
end $$;
select pg_temp.swap('public.owner_order_safety_set(text, text)', $n$    when 'safe_copy' then update public.order_copy_rule set enabled = p_value::boolean, changed_at = now() where one;
    when 'robot_orders' then$n$, $o$    when 'robot_orders' then$o$);
select pg_temp.swap('public.owner_order_safety()', $n$'safe_copy', (select c.enabled from public.order_copy_rule c), 'safe_copies', (select count(*) from public.order_copies), 'judge_orders', s.judge_orders,$n$, $o$'judge_orders', s.judge_orders,$o$);
select pg_temp.swap('public.order_safety_tick(timestamptz)', $n$  perform public.order_copies_old(p_now);
  perform public.order_unanswered(p_now);
$n$, $o$  perform public.order_unanswered(p_now);
$o$);
drop trigger order_copy_done on public.store_orders;
drop function public.order_copy_done();
drop function public.order_copies_old(timestamptz);
drop function public.order_begin_safe(text, text, uuid, text, text, text, text, jsonb, jsonb, jsonb);
drop table public.order_copies;
drop table public.order_copy_rule;
notify pgrst, 'reload schema';
