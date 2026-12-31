-- E-mails to the store's own address become cases, with a drafted answer (owner, 31 Dec 2026; docs/handoff/EMAIL-CASES.md).
-- The same cases as the message form and the helper. A text is kept only sealed (AES, key outside the database) and emptied after 90 days.
-- Everything is off: receiving, sending and the paid sorting are three switches in /admin. Nothing leaves without the owner's tap.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 90); end if; execute replace(v, p_old, p_new); end $$;

-- ---- Switches and limits ------------------------------------------------------------------------------------------------
create table public.mail_settings (
  one boolean primary key default true check (one), receive boolean not null default false, sending boolean not null default false, paid boolean not null default false,
  sender_hour integer not null default 5 check (sender_hour between 1 and 20), all_hour integer not null default 60 check (all_hour between 1 and 200),
  answers_day integer not null default 100 check (answers_day between 1 and 100), warn_at integer not null default 80 check (warn_at between 1 and 100),
  -- The owner's hard stop for the paid sorting: 20 cents a day for everything together, in millionths of a dollar. No setting can pass it.
  paid_day_microusd integer not null default 200000 check (paid_day_microusd between 0 and 200000));
insert into public.mail_settings default values;
create table public.mail_paid (day date primary key, microusd bigint not null default 0 check (microusd >= 0));
-- One row for each e-mail, without a word of it: the same one twice is one entry, and a flood is seen.
create table public.mail_seen (key text primary key check (length(key) between 20 and 128), sender text, kind text not null, at timestamptz not null default now());
create index mail_seen_at on public.mail_seen (at desc);
create table public.mail_days (day date not null, kind text not null check (kind in ('case', 'business', 'spam', 'doubt', 'code', 'limited')), n integer not null default 0, primary key (day, kind));

-- ---- E-mails and answers -------------------------------------------------------------------------------------------------
create table public.case_mails (
  id uuid primary key, case_id bigint not null references public.support_cases(id) on delete cascade, sender text, thread text, store_known boolean not null default true,
  checks jsonb not null default '{}', failed boolean not null default false, attachments integer not null default 0 check (attachments between 0 and 999), can_reply boolean not null default false,
  box text check (length(box) <= 40000), created_at timestamptz not null default now(), emptied_at timestamptz);
create index case_mails_case on public.case_mails (case_id, created_at desc);
create index case_mails_sender on public.case_mails (sender, created_at desc) where sender is not null;
create table public.case_replies (
  id uuid primary key, case_id bigint not null references public.support_cases(id) on delete cascade, mail_id uuid not null references public.case_mails(id) on delete cascade, rev integer not null default 1,
  state text not null default 'draft' check (state in ('draft', 'approved', 'sending', 'sent', 'unsure', 'failed', 'none')), box text check (length(box) <= 40000),
  approved_at timestamptz, approved_via text, taken_at timestamptz, sent_at timestamptz, sent_key text, error text, created_at timestamptz not null default now());
create unique index case_replies_one_draft on public.case_replies (case_id) where state = 'draft';
create index case_replies_waiting on public.case_replies (approved_at) where state in ('approved', 'sending');
create index case_replies_sent_key on public.case_replies (sent_key) where sent_key is not null;
create index case_replies_mail on public.case_replies (mail_id);
-- The owner pressed "Change" in Telegram: the next words typed there are the new text.
create table public.mail_typing (one boolean primary key default true check (one), reply_id uuid not null references public.case_replies(id) on delete cascade, rev integer not null, until timestamptz not null);
do $$ declare t text; begin foreach t in array array['mail_settings', 'mail_paid', 'mail_seen', 'mail_days', 'case_mails', 'case_replies', 'mail_typing'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated', t); end loop; end $$;

alter table public.owner_channel_outbox add column mail_id uuid references public.case_mails(id) on delete set null, add column reply_id uuid references public.case_replies(id) on delete set null;
create index owner_channel_outbox_mail on public.owner_channel_outbox (mail_id) where mail_id is not null;
insert into public.support_rules(kind, title, first_hours, urgent, buttons, what_to_do) values ('notice', 'Official letter or warning', 4, true, 'plain', 'Open the e-mail in Gmail and read it there. Do not press a link in it: open the site yourself. Then decide, or tell Claude.');
alter table public.owner_action_types drop constraint owner_action_types_handler_check;
alter table public.owner_action_types add constraint owner_action_types_handler_check check (handler in ('record', 'order_queue', 'customer_message', 'hide_product', 'ads', 'case', 'stop', 'mail'));
insert into public.owner_action_types(type, title, choices, valid, handler) values ('mail_draft', 'E-mail answer',
  '[{"key":"send","label":"Send","ask":"Exactly the answer shown above leaves as an e-mail to the customer now. Send it?"},{"key":"change","label":"Change"},{"key":"none","label":"No answer needed"}]', '14 days', 'mail');

-- ---- Receiving -----------------------------------------------------------------------------------------------------------
create function public.mail_note(p_kind text, p_now timestamptz) returns void language sql security definer set search_path = '' as $$
  insert into public.mail_days as d (day, kind, n) values ((p_now at time zone 'Asia/Beirut')::date, p_kind, 1) on conflict (day, kind) do update set n = d.n + 1 $$;

/* Asked before anything is worked out. Only a look: mail_save and mail_count decide again under a lock. */
create function public.mail_gate(p_key text, p_sender text, p_now timestamptz default now()) returns text language sql stable security definer set search_path = '' as $$
  select case when not s.receive then 'off' when exists (select 1 from public.mail_seen x where x.key = p_key) then 'seen'
    when (select count(*) from public.mail_seen x where x.sender = p_sender and x.kind <> 'code' and x.at > p_now - interval '1 hour') >= s.sender_hour then 'limited'
    when (select count(*) from public.mail_seen x where x.kind = 'case' and x.at > p_now - interval '1 hour') >= s.all_hour then 'limited' else 'ok' end from public.mail_settings s $$;

/* An e-mail that does not become a case: counted, nothing of it is kept. */
create function public.mail_count(p_key text, p_sender text, p_kind text, p_why text default null, p_now timestamptz default now()) returns text language plpgsql security definer set search_path = '' as $$
declare v_dedupe text; v_id bigint;
begin
  if p_kind not in ('business', 'spam', 'doubt', 'code', 'limited') then raise exception 'unknown_kind' using errcode = '22023'; end if;
  if not (select s.receive from public.mail_settings s) then return 'off'; end if;
  insert into public.mail_seen(key, sender, kind, at) values (p_key, case when p_kind <> 'code' then p_sender end, p_kind, p_now) on conflict do nothing; if not found then return 'seen'; end if;
  perform public.mail_note(p_kind, p_now);
  if p_kind in ('doubt', 'limited') then
    -- One quiet message for six hours, with the number, never with a word of the e-mail.
    v_dedupe := 'mail-' || p_kind || ':' || floor(extract(epoch from p_now) / 21600)::bigint;
    v_id := public.owner_channel_put(p_now, 'mail_' || p_kind, null, v_dedupe, jsonb_strip_nulls(jsonb_build_object('mails', 1, 'why', left(p_why, 40))));
    if v_id is null then update public.owner_channel_outbox o set payload = o.payload || jsonb_build_object('mails', (o.payload->>'mails')::integer + 1) where o.dedupe = v_dedupe and o.sent_at is null; end if;
  end if;
  return 'counted';
end $$;

/* What the store knows about an order, only when number and phone belong together. */
create function public.mail_order(p_store text, p_order text, p_phone_hash text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('status', coalesce(t.status, 'placed'), 'at', case coalesce(t.status, 'placed') when 'delivered' then t.delivered_at when 'placed' then o.created_at end)
    from public.store_orders o left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
   where o.store_code = p_store and o.order_number = p_order and o.phone_hash = p_phone_hash and p_phone_hash is not null and o.status not in ('refused', 'failed') $$;

/* The open draft of a case, if the case waits for an answer by e-mail. */
create function public.mail_draft_of(p_case bigint) returns public.case_replies language sql stable security definer set search_path = '' as $$
  select r from public.case_replies r where r.case_id = p_case and r.state = 'draft' and r.box is not null limit 1 $$;
create function public.mail_draft_action(p_now timestamptz, r public.case_replies) returns uuid language sql security definer set search_path = '' as $$
  select public.owner_action_new(p_now, 'mail_draft', c.store_code, c.number, jsonb_build_object('reply', r.id, 'rev', r.rev, 'case', c.id)) from public.support_cases c where c.id = r.case_id $$;
/* The draft as a message of its own, with its three buttons. */
create function public.mail_tell_draft(p_now timestamptz, r public.case_replies, p_why text, p_urgent boolean) returns void language plpgsql security definer set search_path = '' as $$
declare v_id bigint; c public.support_cases;
begin
  select * into c from public.support_cases x where x.id = r.case_id;
  v_id := public.owner_channel_put(p_now, 'mail_draft', c.store_code, 'mail-draft:' || r.id || ':' || r.rev || ':' || p_why || ':' || c.times_told, jsonb_build_object('case', c.number, 'why', p_why), p_urgent, public.mail_draft_action(p_now, r));
  update public.owner_channel_outbox o set mail_id = r.mail_id, reply_id = r.id where o.id = v_id;
end $$;

create function public.mail_save(p jsonb, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_gate text; v_store text := p->>'store'; v_kind text := p->>'kind'; v_failed boolean := coalesce((p->>'failed')::boolean, true); v_urgent boolean := coalesce((p->>'urgent')::boolean, false);
  v_order text := p->>'order'; v_phone text; v_matches boolean; v_reason text; v_id bigint; v_new boolean := false; c public.support_cases; v_sender text := p->>'sender'; v_slug text; v_n integer; v_mail uuid := (p->>'id')::uuid;
begin
  if (p->>'key') is null or v_sender is null or v_mail is null or (p->>'box') is null or not exists (select 1 from public.support_rules r where r.kind = v_kind) then raise exception 'bad_mail' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('case_mail', 0));
  v_gate := public.mail_gate(p->>'key', v_sender, p_now);
  if v_gate = 'limited' then perform public.mail_count(p->>'key', v_sender, 'limited', null, p_now); end if;
  if v_gate <> 'ok' then return jsonb_build_object('state', v_gate); end if;
  insert into public.mail_seen(key, sender, kind, at) values (p->>'key', v_sender, 'case', p_now); perform public.mail_note('case', p_now);
  -- A sender who failed the check is nobody: no order, no older case, whatever the e-mail says.
  if v_failed then v_order := null; end if;
  if v_order is not null then
    select o.phone_hash into v_phone from public.store_orders o where o.store_code = v_store and o.order_number = v_order and o.status <> 'refused';
    if found and p->>'phone_hash' is not null then v_matches := v_phone = p->>'phone_hash'; end if;
  end if;
  v_reason := case when v_kind in ('damaged', 'wrong', 'missing_item') then v_kind when v_kind in ('late', 'lost_parcel') then 'late' end;
  if not v_failed then
    -- The same person about the same thing: an open case of this address (e-mail or message form), and never one about another order.
    -- Without a store of its own the e-mail may join in any store.
    select x.* into c from public.support_cases x where x.state <> 'closed' and (x.store_code = v_store or not coalesce((p->>'store_known')::boolean, true)) and (v_order is null or x.order_number is null or x.order_number = v_order) and (x.kind = 'notice') = (v_kind = 'notice')
       and (exists (select 1 from public.case_mails y where y.case_id = x.id and y.sender = v_sender and not y.failed) or exists (select 1 from public.customer_messages y where y.case_id = x.id and y.contact_hash = v_sender))
       order by exists (select 1 from public.case_replies y where y.case_id = x.id and y.sent_key = p->>'thread') desc, (x.order_number is not distinct from v_order) desc, x.id desc limit 1 for update;
    if c.id is null and v_matches then select x.* into c from public.support_cases x where x.store_code = v_store and x.state <> 'closed' and x.source = 'orders' and x.order_number = v_order and x.kind in ('late', 'stuck', 'refund') order by x.id limit 1 for update; end if;
  end if;
  if c.id is null then v_new := true; v_id := public.support_open(p_now, v_store, v_kind, 'customer', v_order, v_matches, v_reason);
  else
    v_id := c.id;
    update public.support_cases x set news = true, order_number = coalesce(x.order_number, case when x.store_code = v_store then v_order end), phone_matches = coalesce(v_matches, x.phone_matches), reason = coalesce(v_reason, x.reason),
        kind = case when v_kind in ('person', 'other', 'complaint', 'notice') or x.state = 'refund' then x.kind else v_kind end, due_at = least(x.due_at, p_now + make_interval(hours => (select r.first_hours from public.support_rules r where r.kind = v_kind))) where x.id = v_id;
    perform public.support_log(p_now, v_id, 'customer', 'Wrote again by e-mail: ' || v_kind);
  end if;
  insert into public.case_mails(id, case_id, sender, thread, store_known, checks, failed, attachments, can_reply, box, created_at)
    values (v_mail, v_id, v_sender, p->>'thread', coalesce((p->>'store_known')::boolean, true), coalesce(p->'checks', '{}'), v_failed, least(greatest(coalesce((p->>'attachments')::integer, 0), 0), 999), coalesce((p->>'can_reply')::boolean, false), p->>'box', p_now);
  -- The newest e-mail decides: an older draft that was not sent is replaced.
  update public.case_replies r set state = 'none' where r.case_id = v_id and r.state = 'draft';
  if (p->>'draft') is not null and coalesce((p->>'can_reply')::boolean, false) then insert into public.case_replies(id, case_id, mail_id, box, created_at) values ((p->>'reply')::uuid, v_id, v_mail, p->>'draft', p_now); end if;
  if (select o.tg_user is not null from public.owner_channel o) then
    -- At once, day and night; at most one such message an hour for a case and six in all, so that a flood cannot keep the owner awake.
    if v_urgent and not exists (select 1 from public.owner_channel_outbox o where o.dedupe like 'case:' || v_id || ':%' and o.urgent and o.created_at > p_now - interval '1 hour')
       and (select count(*) from public.owner_channel_outbox o where o.kind = 'case' and o.urgent and o.mail_id is not null and o.created_at > p_now - interval '1 hour') < 6 then
      perform public.support_tell(p_now, v_id, case when v_new then 'new' else 'news' end, true); end if;
    -- Three complaints about one product in a day, from any place: the order must be proven.
    if v_matches and v_kind in ('damaged', 'wrong', 'missing_item', 'return', 'refund', 'warranty', 'complaint') then
      for v_slug in select distinct i->>'slug' from public.store_orders o, jsonb_array_elements(o.items) i where o.store_code = v_store and o.order_number = v_order and i->>'slug' is not null loop
        select count(distinct x.order_number) into v_n from public.support_cases x join public.store_orders o on (o.store_code, o.order_number) = (x.store_code, x.order_number)
         where x.store_code = v_store and x.phone_matches and x.kind in ('damaged', 'wrong', 'missing_item', 'return', 'refund', 'warranty', 'complaint') and x.opened_at > p_now - interval '1 day' and exists (select 1 from jsonb_array_elements(o.items) i where i->>'slug' = v_slug);
        if v_n >= 3 then perform public.owner_channel_put(p_now, 'mail_product', v_store, 'mail-product:' || v_store || ':' || v_slug || ':' || (p_now at time zone 'Asia/Beirut')::date, jsonb_build_object('cases', v_n, 'title', coalesce((select l.title from public.country_listings l where l.store_code = v_store and l.slug = v_slug limit 1), v_slug)), true); end if;
      end loop;
    end if;
  end if;
  return jsonb_build_object('state', 'saved', 'case', (select x.number from public.support_cases x where x.id = v_id), 'new', v_new);
end $$;

-- ---- The answer: decided once, sent once -----------------------------------------------------------------------------------
/* null = approved. Otherwise the word that says why not. */
create function public.mail_approve(p_now timestamptz, p_reply uuid, p_rev integer, p_via text) returns text language plpgsql security definer set search_path = '' as $$
declare r public.case_replies; s public.mail_settings; v_n integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('case_mail_answers', 0));
  select * into s from public.mail_settings; select * into r from public.case_replies x where x.id = p_reply for update;
  if r.id is null or r.box is null then return 'mail_gone'; end if;
  if r.state in ('approved', 'sending', 'sent', 'unsure') then return 'mail_already'; end if;
  if r.state <> 'draft' or r.rev is distinct from p_rev then return 'mail_changed'; end if;
  if not (select m.can_reply from public.case_mails m where m.id = r.mail_id) then return 'mail_no_reply'; end if;
  if not s.sending then return 'mail_off'; end if;
  select count(*) into v_n from public.case_replies x where x.approved_at > p_now - interval '1 day' and x.state in ('approved', 'sending', 'sent', 'unsure');
  if v_n >= s.answers_day then return 'mail_limit'; end if;
  update public.case_replies x set state = 'approved', approved_at = p_now, approved_via = p_via, error = null where x.id = r.id;
  delete from public.mail_typing t where t.reply_id = r.id;
  if v_n + 1 >= s.warn_at then perform public.owner_channel_put(p_now, 'mail_limit', null, 'mail-limit:' || (p_now at time zone 'Asia/Beirut')::date || case when v_n + 1 >= s.answers_day then ':full' else '' end, jsonb_build_object('sent', v_n + 1, 'limit', s.answers_day), true); end if;
  return null;
end $$;

/* "No answer needed": the draft goes; a case that only asked something is closed with it. */
create function public.mail_drop(p_now timestamptz, p_reply uuid, p_rev integer, p_via text) returns text language plpgsql security definer set search_path = '' as $$
declare r public.case_replies; c public.support_cases;
begin
  select * into r from public.case_replies x where x.id = p_reply for update;
  if r.id is null then return 'mail_gone'; end if;
  if r.state in ('approved', 'sending', 'sent', 'unsure') then return 'mail_already'; end if;
  if r.state <> 'draft' or r.rev is distinct from p_rev then return 'mail_changed'; end if;
  update public.case_replies x set state = 'none' where x.id = r.id; delete from public.mail_typing t where t.reply_id = r.id;
  select * into c from public.support_cases x where x.id = r.case_id;
  if c.state <> 'closed' and public.support_buttons(c.kind, c.state) = 'case_plain' then return public.support_step(p_now, c.id, 'solved', null, p_via); end if;
  perform public.support_log(p_now, r.case_id, p_via, 'No answer by e-mail needed');
  return null;
end $$;

/* A new text: a new revision, so an older message with the older text can no longer send anything. */
create function public.mail_draft_set(p_reply uuid, p_rev integer, p_box text, p_via text default 'telegram', p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare r public.case_replies;
begin
  update public.case_replies x set box = p_box, rev = x.rev + 1 where x.id = p_reply and x.state = 'draft' and x.rev = p_rev and x.box is not null returning * into r;
  if r.id is null then return null; end if;
  delete from public.mail_typing t where t.reply_id = r.id; perform public.support_log(p_now, r.case_id, p_via, 'Changed the drafted answer');
  if p_via = 'telegram' then perform public.mail_tell_draft(p_now, r, 'changed', true); end if;
  return r.rev;
end $$;
/* The owner typed something in the chat: is it the new text of a draft? */
create function public.mail_typed(p_user bigint, p_cancel boolean, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.mail_typing; r public.case_replies;
begin
  if not exists (select 1 from public.owner_channel c where c.tg_user = p_user) then return null; end if;
  delete from public.mail_typing x where x.one returning * into t;
  if t.reply_id is null or t.until <= p_now then return null; end if;
  if p_cancel then return jsonb_build_object('state', 'cancelled'); end if;
  select * into r from public.case_replies x where x.id = t.reply_id;
  if r.state <> 'draft' or r.rev <> t.rev or r.box is null then return jsonb_build_object('state', 'changed'); end if;
  return jsonb_build_object('state', 'type', 'reply', r.id, 'rev', r.rev, 'box', r.box);
end $$;

/* The mail program asks every minute. An answer is handed out once: when nobody says how it went, it is never sent again by itself. */
create function public.mail_take(p_limit integer default 5, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; v jsonb;
begin
  for r in update public.case_replies x set state = 'unsure' where x.state = 'sending' and x.taken_at < p_now - interval '10 minutes' returning x.id, x.case_id loop perform public.mail_unsure(p_now, r.id); end loop;
  if not (select s.sending from public.mail_settings s) then return '[]'; end if;
  with a as (update public.case_replies x set state = 'sending', taken_at = p_now where x.id in (select y.id from public.case_replies y where y.state = 'approved' and y.box is not null order by y.approved_at limit least(greatest(p_limit, 1), 10) for update skip locked) returning x.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'box', a.box, 'case', c.number, 'mail', m.id, 'mail_box', m.box) order by a.approved_at), '[]') into v from a join public.support_cases c on c.id = a.case_id join public.case_mails m on m.id = a.mail_id;
  return v;
end $$;
create function public.mail_unsure(p_now timestamptz, p_reply uuid) returns void language sql security definer set search_path = '' as $$
  select public.owner_channel_put(p_now, 'mail_unsure', c.store_code, 'mail-unsure:' || r.id, jsonb_build_object('case', c.number)) from public.case_replies r join public.support_cases c on c.id = r.case_id where r.id = p_reply $$;
create function public.mail_done(p_id uuid, p_result text, p_sent_key text default null, p_error text default null, p_now timestamptz default now()) returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.case_replies; v_back boolean;
begin
  select * into r from public.case_replies x where x.id = p_id for update; if r.id is null or r.state not in ('sending', 'unsure') then return false; end if;
  if p_result = 'sent' then
    update public.case_replies x set state = 'sent', sent_at = p_now, sent_key = p_sent_key, error = null where x.id = r.id;
    -- It was late, not lost: the worry that has not been told yet is taken back.
    delete from public.owner_channel_outbox o where o.dedupe = 'mail-unsure:' || r.id and o.sent_at is null;
    update public.support_cases c set state = 'customer', due_at = p_now + interval '72 hours', reminded_at = null where c.id = r.case_id and c.state = 'open';
    perform public.support_log(p_now, r.case_id, 'rule', 'Answer sent by e-mail');
  elsif p_result = 'refused' and r.state = 'sending' then
    -- Certainly not sent: it becomes a draft again, with fresh buttons, unless a newer e-mail already brought a newer draft.
    v_back := not exists (select 1 from public.case_replies x where x.case_id = r.case_id and x.state = 'draft');
    update public.case_replies x set state = case when v_back then 'draft' else 'failed' end, rev = x.rev + 1, approved_at = null, error = left(p_error, 80) where x.id = r.id returning * into r;
    if v_back then perform public.mail_tell_draft(p_now, r, 'failed', false); end if;
  elsif r.state = 'sending' then update public.case_replies x set state = 'unsure', error = left(p_error, 80) where x.id = r.id; perform public.mail_unsure(p_now, r.id);
  end if;
  return true;
end $$;

-- ---- The paid sorting (off): the highest possible cost is taken before the call ----------------------------------------------
create function public.mail_paid_take(p_microusd integer, p_now timestamptz default now()) returns text language plpgsql security definer set search_path = '' as $$
declare s public.mail_settings; v_day date := (p_now at time zone 'UTC')::date; v_n bigint;
begin
  if p_microusd is null or p_microusd <= 0 then return 'limit'; end if;
  perform pg_advisory_xact_lock(hashtextextended('case_mail_paid', 0)); select * into s from public.mail_settings;
  if not s.paid then return 'off'; end if; if public.brain_ai_paused() then return 'paused'; end if;
  select coalesce(sum(x.microusd), 0) into v_n from public.mail_paid x where x.day = v_day;
  if v_n + p_microusd > s.paid_day_microusd then return 'limit'; end if;
  insert into public.mail_paid as x (day, microusd) values (v_day, p_microusd) on conflict (day) do update set microusd = x.microusd + p_microusd; return 'ok';
end $$;
create function public.mail_paid_settle(p_reserved integer, p_spent integer, p_now timestamptz default now()) returns void language sql security definer set search_path = '' as $$
  update public.mail_paid x set microusd = greatest(x.microusd - greatest(p_reserved, 0) + greatest(p_spent, 0), 0) where x.day = (p_now at time zone 'UTC')::date $$;

-- ---- After 90 days -----------------------------------------------------------------------------------------------------------
create function public.mail_clean(p_now timestamptz) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.owner_channel_outbox(kind, dedupe, payload, send_after, tg_chat, created_at)
  select 'erase', 'erase:' || o.id, jsonb_build_object('tg_message', o.tg_message), p_now, o.tg_chat, p_now from public.owner_channel_outbox o join public.case_mails x on x.id = o.mail_id
   where x.created_at < p_now - interval '90 days' and o.tg_message is not null and o.kind <> 'erase' on conflict do nothing;
  delete from public.owner_channel_outbox o using public.case_mails x where x.id = o.mail_id and x.created_at < p_now - interval '90 days' and o.kind <> 'erase';
  update public.case_replies r set box = null, state = case when r.state in ('draft', 'approved') then 'none' else r.state end from public.case_mails x where x.id = r.mail_id and x.created_at < p_now - interval '90 days' and r.box is not null;
  update public.case_mails x set box = null, sender = null, thread = null, emptied_at = p_now where x.created_at < p_now - interval '90 days' and x.emptied_at is null;
  delete from public.mail_seen x where x.at < p_now - interval '90 days'; delete from public.mail_days x where x.day < (p_now - interval '400 days')::date; delete from public.mail_paid x where x.day < (p_now - interval '400 days')::date;
end $$;
select pg_temp.swap('public.owner_channel_collect(timestamptz)', $o$    delete from public.customer_messages x where x.created_at < p_now - interval '90 days';
$o$, $n$    delete from public.customer_messages x where x.created_at < p_now - interval '90 days';
    perform public.mail_clean(p_now);
$n$);

-- ---- The case, the outbox and the buttons learn about e-mails --------------------------------------------------------------------
create function public.mail_card(p_case bigint) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when count(*) > 0 then jsonb_strip_nulls(jsonb_build_object('mails', count(*), 'failed', nullif(bool_or(m.failed), false), 'store_unknown', nullif(not bool_or(m.store_known), false), 'attachments', nullif(sum(m.attachments), 0),
    'draft', nullif((public.mail_draft_of(p_case)).id is not null, false), 'emptied', nullif(bool_and(m.box is null), false))) end from public.case_mails m where m.case_id = p_case $$;
select pg_temp.swap('public.support_card(public.support_cases,timestamptz)', $o$      'reason', c.reason,$o$, $n$      'mail', public.mail_card(c.id), 'reason', c.reason,$n$);
select pg_temp.swap('public.support_tell(timestamptz,bigint,text,boolean)', $o$v_id bigint; v_urgent boolean;$o$, $n$v_id bigint; v_urgent boolean; v_mail public.case_mails; v_draft public.case_replies; v_plain boolean;$n$);
select pg_temp.swap('public.support_tell(timestamptz,bigint,text,boolean)', $o$  v_action := public.owner_action_new(p_now, public.support_buttons(c.kind, c.state), c.store_code, c.number, jsonb_build_object('case', c.id));$o$,
  $n$  -- An e-mail comes with its drafted answer: under a plain question in one message, under a case with steps at Taager as a second one.
  select * into v_mail from public.case_mails x where x.case_id = c.id and x.box is not null and not exists (select 1 from public.customer_messages m where m.id = v_message and m.created_at > x.created_at) order by x.created_at desc, x.id limit 1;
  if v_mail.id is not null then v_message := null; v_draft := public.mail_draft_of(c.id); end if; v_plain := public.support_buttons(c.kind, c.state) = 'case_plain';
  v_action := case when v_draft.id is not null and v_plain then public.mail_draft_action(p_now, v_draft) else public.owner_action_new(p_now, public.support_buttons(c.kind, c.state), c.store_code, c.number, jsonb_build_object('case', c.id)) end;$n$);
select pg_temp.swap('public.support_tell(timestamptz,bigint,text,boolean)', $o$v_urgent, v_action, v_message);
$o$, $n$v_urgent, v_action, v_message);
  if v_mail.id is not null then
    update public.owner_channel_outbox o set mail_id = v_mail.id, reply_id = case when v_plain then v_draft.id end where o.id = v_id;
    if v_draft.id is not null and not v_plain then perform public.mail_tell_draft(p_now, v_draft, p_why, v_urgent); end if;
  end if;
$n$);
select pg_temp.swap('public.owner_channel_take(integer,timestamptz)', $o$'topic', m.topic, 'at', m.created_at) end) order by$o$, $n$'topic', m.topic, 'at', m.created_at) end,
           'mail', (select jsonb_build_object('id', x.id, 'box', x.box, 'failed', x.failed, 'attachments', x.attachments, 'can_reply', x.can_reply, 'at', x.created_at) from public.case_mails x where x.id = a.mail_id and x.box is not null),
           'draft', (select jsonb_build_object('id', x.id, 'rev', x.rev, 'box', x.box) from public.case_replies x where x.id = a.reply_id and x.state = 'draft' and x.box is not null and x.rev = coalesce((w.payload->>'rev')::integer, x.rev))) order by$n$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$  elsif t.handler = 'customer_message' then
    if p_choice = 'done'$o$, $n$  elsif t.handler = 'mail' then
    if p_choice = 'change' then
      if exists (select 1 from public.case_replies r where r.id = (a.payload->>'reply')::uuid and r.state = 'draft' and r.rev = (a.payload->>'rev')::integer and r.box is not null) then
        insert into public.mail_typing(reply_id, rev, until) values ((a.payload->>'reply')::uuid, (a.payload->>'rev')::integer, p_now + interval '30 minutes') on conflict (one) do update set reply_id = excluded.reply_id, rev = excluded.rev, until = excluded.until;
        v_info := v_info || jsonb_build_object('note', 'mail_type');
      else v_info := v_info || jsonb_build_object('note', 'mail_changed'); end if;
    elsif p_choice = 'send' then v_info := v_info || jsonb_build_object('note', public.mail_approve(p_now, (a.payload->>'reply')::uuid, (a.payload->>'rev')::integer, 'telegram'));
    else v_info := v_info || jsonb_build_object('note', public.mail_drop(p_now, (a.payload->>'reply')::uuid, (a.payload->>'rev')::integer, 'telegram')); end if;
    if v_info->>'note' is not null then perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true); return v_info || jsonb_build_object('state', 'case_no', 'choice', p_choice); end if;
  elsif t.handler = 'customer_message' then
    if p_choice = 'done'$n$);

-- ---- The admin page ---------------------------------------------------------------------------------------------------------------
create function public.owner_mail_case(p_case text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_id bigint;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  select c.id into v_id from public.support_cases c where c.number = p_case; if v_id is null then raise exception 'unknown_case' using errcode = '22023'; end if;
  return jsonb_build_object('mails', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'box', m.box, 'at', m.created_at, 'checks', m.checks, 'failed', m.failed, 'attachments', m.attachments, 'can_reply', m.can_reply) order by m.created_at), '[]') from (select * from public.case_mails x where x.case_id = v_id order by x.created_at desc limit 20) m),
    'replies', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'rev', r.rev, 'state', r.state, 'box', r.box, 'at', coalesce(r.sent_at, r.approved_at, r.created_at)) order by r.created_at), '[]') from public.case_replies r where r.case_id = v_id and r.state not in ('none', 'failed')), 'sending', (select s.sending from public.mail_settings s));
end $$;
create function public.owner_mail_act(p_reply uuid, p_rev integer, p_what text, p_box text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v text; v_rev integer;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_what = 'send' then v := public.mail_approve(now(), p_reply, p_rev, 'admin'); elsif p_what = 'none' then v := public.mail_drop(now(), p_reply, p_rev, 'admin');
  elsif p_what = 'change' and p_box is not null then v_rev := public.mail_draft_set(p_reply, p_rev, p_box, 'admin'); if v_rev is null then v := 'mail_changed'; end if;
  else raise exception 'unknown_step' using errcode = '22023'; end if;
  return jsonb_strip_nulls(jsonb_build_object('done', v is null, 'why', v, 'rev', v_rev));
end $$;
create function public.owner_mail_settings(p_set jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_set is not null then
    update public.mail_settings s set receive = coalesce((p_set->>'receive')::boolean, s.receive), sending = coalesce((p_set->>'sending')::boolean, s.sending), paid = coalesce((p_set->>'paid')::boolean, s.paid) where s.one;
    insert into public.owner_channel_log(at, who, via, what, subject) values (now(), auth.uid(), 'admin', 'E-mail settings', left(p_set::text, 120));
  end if;
  return (select jsonb_build_object('receive', s.receive, 'sending', s.sending, 'paid', s.paid, 'limit', s.answers_day, 'answers', (select count(*) from public.case_replies r where r.approved_at > now() - interval '1 day' and r.state in ('approved', 'sending', 'sent', 'unsure')),
    'week', (select coalesce(jsonb_object_agg(x.kind, x.n), '{}') from (select d.kind, sum(d.n) as n from public.mail_days d where d.day > (now() at time zone 'Asia/Beirut')::date - 7 group by d.kind) x)) from public.mail_settings s);
end $$;

-- ---- Who may call what ---------------------------------------------------------------------------------------------------------------
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'mail\_%' or p.proname like 'owner\_mail\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.proname like 'owner\_mail\_%' then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.proname in ('mail_gate', 'mail_count', 'mail_order', 'mail_save', 'mail_draft_set', 'mail_typed', 'mail_take', 'mail_done', 'mail_paid_take', 'mail_paid_settle') then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop; end $$;
notify pgrst, 'reload schema';
