-- The owner is told once when a store's night comes near its limit (session 38, 31 December 2026; docs/handoff/LIGHT-NIGHT.md).
-- The night is two calls of 150 seconds. Each writes how long it took ("nightly time_work", "nightly time_checks"; daily.ts, timeLine). Above
-- 100 seconds: one Telegram message, "The nightly work takes too long", and one line in /admin; it closes by itself after a shorter night.
-- The launch gate does not look at it: a long night that finished is a good night. A night without these lines (older code) says nothing.
-- Undo: docs/handoff/undo/night-time-warning-undo.sql. Test: docs/night-time-warning-test.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $o$coalesce(v_told->'nightly', '[]') || jsonb_build_object('store', s.code, 'steps', v_steps)); end if;
$o$, $n$coalesce(v_told->'nightly', '[]') || jsonb_build_object('store', s.code, 'steps', v_steps)); end if;
      -- A night that finished, but with less than 50 of its 150 seconds left.
      v_left := case when v_steps is null then (select max((r->>'ms')::numeric) from jsonb_array_elements(v_h.results) r where r->>'name' like 'nightly time\_%') end;
      if public.owner_channel_problem(p_now, 'night_long:' || s.code, 'night_long', s.code, coalesce(v_left > 100000, false), jsonb_build_object('n', round(v_left / 1000))) then v_told := jsonb_set(v_told, '{night_long}', coalesce(v_told->'night_long', '[]') || jsonb_build_object('store', s.code, 'n', round(v_left / 1000))); end if;
$n$);
drop function pg_temp.swap(text, text, text);
