-- Rollback-only test for 20270125100000_helper_learns.sql.
begin;
do $$
declare u uuid; r jsonb; i int; t text;
begin
 if public.public_helper_note('sa','question','عندكم فرع في الدمام') <> 'off' or exists (select 1 from public.helper_asked) then raise exception 'must start off'; end if;
 select user_id into u from public.dashboard_members group by user_id having count(distinct store_code)=5 limit 1;
 if u is null then raise exception 'no owner of all stores'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true); perform set_config('request.jwt.claim.sub',u::text,true); perform set_config('request.jwt.claim.role','authenticated',true);
 if not public.owner_helper_switch(true) then raise exception 'switch'; end if;
 -- The same question written a little differently is one line.
 foreach t in array array['عندكم فرع في الدمام؟','عندكم فرع فى الدمام','عِندكم  فرع في الدمام!!'] loop if public.public_helper_note('sa','question',t) <> 'ok' then raise exception 'note %', t; end if; end loop;
 if (select count(*) from public.helper_asked) <> 1 or (select times from public.helper_asked) <> 3 then raise exception 'one line, three times: %', (select jsonb_agg(to_jsonb(a)) from public.helper_asked a); end if;
 -- Nothing that could be a person, a link or a tag.
 foreach t in array array['رقمي 0551234567','رقمي ٠٥٥١٢٣٤٥٦٧','05 51 23','name@example.com','<b>x</b>','https://example.com','','x'] loop if public.public_helper_note('sa','question',t) <> 'no' then raise exception 'kept: %', t; end if; end loop;
 if public.public_helper_note('xx','question','سؤال عادي') <> 'no' or public.public_helper_note('sa','other','سؤال عادي') <> 'no' then raise exception 'store or kind'; end if;
 perform public.public_helper_note('eg','product','بيانو كهربائي'); perform public.public_helper_note('eg','product','بيانو كهربائي');
 r := public.owner_helper_week();
 if jsonb_array_length(r->'asked') <> 2 or not (r->>'on')::boolean then raise exception 'lists %', r; end if;
 perform public.owner_helper_answer('sa','عندكم فرع في الدمام؟','نحن متجر على الإنترنت، ونوصل إلى باب البيت.');
 perform public.owner_helper_drop('eg','product','بيانو كهربائي');
 if jsonb_array_length(public.owner_helper_week()->'asked') <> 0 or jsonb_array_length(public.public_helper_answers('sa')) <> 1 or public.public_helper_answers('eg') <> '[]' then raise exception 'answered and dropped'; end if;
 -- A second approval replaces the first; ending it takes it away.
 perform public.owner_helper_answer('sa','عندكم فرع في الدمام','نحن متجر على الإنترنت فقط.');
 if jsonb_array_length(public.public_helper_answers('sa')) <> 1 then raise exception 'two answers to one question'; end if;
 perform public.owner_helper_end((public.owner_helper_week()->'answers'->0->>'id')::uuid);
 if public.public_helper_answers('sa') <> '[]' then raise exception 'not ended'; end if;
 begin perform public.owner_helper_answer('sa','سؤال','<script>'); raise exception 'tag taken'; exception when sqlstate '22023' then null; end;
 -- The day's limit, the week's lines and the clean-up.
 update public.helper_learning set notes = day_most, day = (now() at time zone 'UTC')::date where only_row;
 if public.public_helper_note('sa','question','سؤال جديد تماما') <> 'full' then raise exception 'day limit'; end if;
 update public.helper_learning set day = day - 1 where only_row;
 if public.public_helper_note('sa','question','سؤال جديد تماما') <> 'ok' then raise exception 'new day'; end if;
 if (select notes from public.helper_learning) <> 1 then raise exception 'the count starts again'; end if;
 insert into public.helper_asked(store_code,week,kind,norm,words) values ('sa','2026-01-05','question','قديم','قديم');
 update public.helper_asked set week = date_trunc('week', now() at time zone 'UTC')::date - 7 where norm like 'سؤال%';
 t := public.helper_week_tick();
 if t not in ('sent','not_linked') or exists (select 1 from public.helper_asked where norm = 'قديم') then raise exception 'weekly step: %', t; end if;
 update public.helper_learning set week_lines = 1 where only_row;
 if public.public_helper_note('sa','question','سطر اخر جديد') <> 'full' then raise exception 'week limit'; end if;
 -- One sender notes a small share of the day, whatever part of his IPv6 block he writes from; another is still heard; the mark says nothing (20270130110000).
 update public.helper_learning set week_lines = 1000, notes = 0, day_most = 1000, sender_most = 15 where only_row; delete from public.helper_senders where true;
 for i in 1..40 loop perform set_config('request.headers', '{"cf-connecting-ip":"2a02:1:2:3::' || to_hex(i) || '"}', true); perform public.public_helper_note('sa','question','كلام غريب من شخص واحد رقم ' || chr(1575 + i % 20) || chr(1576 + i / 20)); end loop;
 if (select notes from public.helper_learning) <> 15 then raise exception 'one sender noted %', (select notes from public.helper_learning); end if;
 perform set_config('request.headers', '{"cf-connecting-ip":"203.0.113.9"}', true);
 if public.public_helper_note('sa','question','سؤال من شخص اخر') <> 'ok' then raise exception 'the other sender is not heard'; end if;
 if (select count(*) from public.helper_senders) <> 2 or exists (select 1 from public.helper_senders where mark !~ '^[0-9a-f]{64}$') then raise exception 'marks'; end if;
 update public.helper_senders set day = day - 1 where true; t := (select sender_salt from public.helper_learning); perform public.public_helper_note('sa','question','سؤال من شخص اخر');
 if (select count(*) from public.helper_senders) <> 1 or (select sender_salt from public.helper_learning) = t then raise exception 'yesterday stays'; end if;
 perform public.owner_helper_switch(false);
 if public.public_helper_note('sa','question','سؤال') <> 'off' or public.public_helper_answers('sa') <> '[]' then raise exception 'off is off'; end if;
end $$;
set role anon;
do $$ begin
 begin perform public.owner_helper_week(); raise exception 'a visitor reads the lists'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.helper_asked; raise exception 'a visitor reads the table'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'helper learns: passed' as result;
