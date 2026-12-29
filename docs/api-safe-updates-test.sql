-- Rollback-only test for 20261231191000. scripts/local-db/run.sh runs every test on a connection like the API's: an UPDATE or DELETE without WHERE is refused.
-- For the practice copy. A hand-run session on the real database has no such protection: there, use Staging SQL, kind "proof", owner_channel_proof.
begin;
do $$
declare said text;
begin
 begin perform public.owner_channel_proof(); said := 'no answer'; exception when others then said := sqlerrm; end;
 if said <> 'PROVEN, all undone' then raise exception 'the owner''s Telegram on an API connection: %', said; end if;
 if exists (select 1 from public.owner_channel where tg_user = -1 or bot_name = 'proof') or exists (select 1 from public.owner_channel_outbox where tg_chat = -1) then raise exception 'the proof left something behind'; end if;
 begin delete from public.owner_channel_problems; said := 'accepted'; exception when cardinality_violation then said := 'refused'; end;
 if said <> 'refused' then raise exception 'a DELETE without WHERE was accepted'; end if;
 if has_function_privilege('anon', 'public.owner_channel_proof()', 'execute') or has_function_privilege('authenticated', 'public.owner_channel_proof()', 'execute') or has_function_privilege('service_role', 'public.owner_channel_news(timestamptz)', 'execute') then raise exception 'open'; end if;
 raise notice 'api safe updates ok';
end $$;
rollback;
