-- Undo of 20270127090000_case_mails.sql: the e-mails and drafts are deleted here (Gmail keeps every e-mail). The cases stay. Before running it, set the
-- address back to plain forwarding in Cloudflare (docs/handoff/EMAIL-CASES.md, "The way back"), and deploy the older Telegram function afterwards.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 90); end if; execute replace(v, p_old, p_new); end $$;

select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$  elsif t.handler = 'mail' then
    if p_choice = 'change' then
      if exists (select 1 from public.case_replies r where r.id = (a.payload->>'reply')::uuid and r.state = 'draft' and r.rev = (a.payload->>'rev')::integer and r.box is not null) then
        insert into public.mail_typing(reply_id, rev, until) values ((a.payload->>'reply')::uuid, (a.payload->>'rev')::integer, p_now + interval '30 minutes') on conflict (one) do update set reply_id = excluded.reply_id, rev = excluded.rev, until = excluded.until;
        v_info := v_info || jsonb_build_object('note', 'mail_type');
      else v_info := v_info || jsonb_build_object('note', 'mail_changed'); end if;
    elsif p_choice = 'send' then v_info := v_info || jsonb_build_object('note', public.mail_approve(p_now, (a.payload->>'reply')::uuid, (a.payload->>'rev')::integer, 'telegram'));
    else v_info := v_info || jsonb_build_object('note', public.mail_drop(p_now, (a.payload->>'reply')::uuid, (a.payload->>'rev')::integer, 'telegram')); end if;
    if v_info->>'note' is not null then perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true); return v_info || jsonb_build_object('state', 'case_no', 'choice', p_choice); end if;
  elsif t.handler = 'customer_message' then
    if p_choice = 'done'$o$, $n$  elsif t.handler = 'customer_message' then
    if p_choice = 'done'$n$);
select pg_temp.swap('public.owner_channel_take(integer,timestamptz)', $o$'topic', m.topic, 'at', m.created_at) end,
           'mail', (select jsonb_build_object('id', x.id, 'box', x.box, 'failed', x.failed, 'attachments', x.attachments, 'can_reply', x.can_reply, 'at', x.created_at) from public.case_mails x where x.id = a.mail_id and x.box is not null),
           'draft', (select jsonb_build_object('id', x.id, 'rev', x.rev, 'box', x.box) from public.case_replies x where x.id = a.reply_id and x.state = 'draft' and x.box is not null and x.rev = coalesce((w.payload->>'rev')::integer, x.rev))) order by$o$, $n$'topic', m.topic, 'at', m.created_at) end) order by$n$);
select pg_temp.swap('public.support_tell(timestamptz,bigint,text,boolean)', $o$v_urgent, v_action, v_message);
  if v_mail.id is not null then
    update public.owner_channel_outbox o set mail_id = v_mail.id, reply_id = case when v_plain then v_draft.id end where o.id = v_id;
    if v_draft.id is not null and not v_plain then perform public.mail_tell_draft(p_now, v_draft, p_why, v_urgent); end if;
  end if;
$o$, $n$v_urgent, v_action, v_message);
$n$);
select pg_temp.swap('public.support_tell(timestamptz,bigint,text,boolean)', $o$  -- An e-mail comes with its drafted answer: under a plain question in one message, under a case with steps at Taager as a second one.
  select * into v_mail from public.case_mails x where x.case_id = c.id and x.box is not null and not exists (select 1 from public.customer_messages m where m.id = v_message and m.created_at > x.created_at) order by x.created_at desc, x.id limit 1;
  if v_mail.id is not null then v_message := null; v_draft := public.mail_draft_of(c.id); end if; v_plain := public.support_buttons(c.kind, c.state) = 'case_plain';
  v_action := case when v_draft.id is not null and v_plain then public.mail_draft_action(p_now, v_draft) else public.owner_action_new(p_now, public.support_buttons(c.kind, c.state), c.store_code, c.number, jsonb_build_object('case', c.id)) end;$o$, $n$  v_action := public.owner_action_new(p_now, public.support_buttons(c.kind, c.state), c.store_code, c.number, jsonb_build_object('case', c.id));$n$);
select pg_temp.swap('public.support_tell(timestamptz,bigint,text,boolean)', $o$v_id bigint; v_urgent boolean; v_mail public.case_mails; v_draft public.case_replies; v_plain boolean;$o$, $n$v_id bigint; v_urgent boolean;$n$);
select pg_temp.swap('public.support_card(public.support_cases,timestamptz)', $o$      'mail', public.mail_card(c.id), 'reason', c.reason,$o$, $n$      'reason', c.reason,$n$);
select pg_temp.swap('public.owner_channel_collect(timestamptz)', $o$    delete from public.customer_messages x where x.created_at < p_now - interval '90 days';
    perform public.mail_clean(p_now);
$o$, $n$    delete from public.customer_messages x where x.created_at < p_now - interval '90 days';
$n$);
delete from public.owner_channel_outbox o where o.kind like 'mail\_%' or o.action_id in (select a.id from public.owner_actions a where a.type = 'mail_draft');
delete from public.owner_actions a where a.type = 'mail_draft';
delete from public.owner_action_types t where t.type = 'mail_draft';
-- Only its own word leaves the list: a handler that came later (the sync rhythm) stays.
do $$ declare v text := (select pg_get_constraintdef(c.oid) from pg_constraint c where c.conrelid = 'public.owner_action_types'::regclass and c.conname = 'owner_action_types_handler_check'); begin
  if position(', ''mail''::text' in v) = 0 then raise exception 'the word mail is not in the list: %', v; end if;
  alter table public.owner_action_types drop constraint owner_action_types_handler_check;
  execute 'alter table public.owner_action_types add constraint owner_action_types_handler_check ' || replace(v, ', ''mail''::text', ''); end $$;
update public.support_cases c set kind = 'other' where c.kind = 'notice';
delete from public.support_rules r where r.kind = 'notice';
alter table public.owner_channel_outbox drop column mail_id, drop column reply_id;
drop function public.owner_mail_settings(jsonb);
drop function public.owner_mail_act(uuid, integer, text, text);
drop function public.owner_mail_case(text);
drop function public.mail_card(bigint);
drop function public.mail_clean(timestamptz);
drop function public.mail_paid_settle(integer, integer, timestamptz);
drop function public.mail_paid_take(integer, timestamptz);
drop function public.mail_done(uuid, text, text, text, timestamptz);
drop function public.mail_unsure(timestamptz, uuid);
drop function public.mail_take(integer, timestamptz);
drop function public.mail_typed(bigint, boolean, timestamptz);
drop function public.mail_draft_set(uuid, integer, text, text, timestamptz);
drop function public.mail_drop(timestamptz, uuid, integer, text);
drop function public.mail_approve(timestamptz, uuid, integer, text);
drop function public.mail_save(jsonb, timestamptz);
drop function public.mail_tell_draft(timestamptz, public.case_replies, text, boolean);
drop function public.mail_draft_action(timestamptz, public.case_replies);
drop function public.mail_draft_of(bigint);
drop function public.mail_order(text, text, text);
drop function public.mail_count(text, text, text, text, timestamptz);
drop function public.mail_gate(text, text, timestamptz);
drop function public.mail_note(text, timestamptz);
drop table public.mail_typing;
drop table public.case_replies;
drop table public.case_mails;
drop table public.mail_days;
drop table public.mail_seen;
drop table public.mail_paid;
drop table public.mail_settings;
notify pgrst, 'reload schema';
