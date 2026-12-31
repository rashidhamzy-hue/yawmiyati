-- The helper learns (owner, 31 Dec 2026): what people asked that it could not answer, and products they asked for that we do not have.
-- Two weekly lists for the owner. Nothing about the person is kept: no address, no time finer than the week, no order, and words that
-- hold a number of five digits or an e-mail are refused here too. Everything is OFF until the owner switches it on.
create table public.helper_learning (
  only_row boolean primary key default true check (only_row),
  switched_on boolean not null default false,
  day date, notes integer not null default 0,
  -- The limits are chosen by the database when the owner first switches this on, so they stand in no public file. Empty = nothing is kept.
  day_most integer check (day_most > 0), week_lines integer check (week_lines > 0),
  updated_at timestamptz not null default now(), updated_by uuid
);
insert into public.helper_learning default values;
create table public.helper_asked (
  store_code text not null check (store_code in ('sa','ae','om','eg','iq')),
  week date not null,
  kind text not null check (kind in ('question','product')),
  norm text not null check (length(norm) between 2 and 160),
  words text not null check (length(words) between 2 and 160),
  times integer not null default 1,
  state text not null default 'open' check (state in ('open','answered','dropped')),
  primary key (store_code, week, kind, norm)
);
create table public.helper_answers (
  id uuid primary key default gen_random_uuid(),
  store_code text not null check (store_code in ('sa','ae','om','eg','iq')),
  norm text not null, words text not null check (length(words) between 2 and 160),
  answer text not null check (length(answer) between 5 and 400),
  approved_at timestamptz not null default now(), approved_by uuid not null, ended_at timestamptz
);
create unique index helper_answers_one on public.helper_answers(store_code, norm) where ended_at is null;
alter table public.helper_learning enable row level security;
alter table public.helper_asked enable row level security;
alter table public.helper_answers enable row level security;
revoke all on public.helper_learning, public.helper_asked, public.helper_answers from public, anon, authenticated;

/** The same question written a little differently is one line of the list. */
create function public.helper_norm(p text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(regexp_replace(lower(coalesce(p, '')), '[\u064b-\u0652\u0640]', '', 'g'), 'أإآةى', 'ااا' || 'هي'), '[^[:alnum:]]+', ' ', 'g'))
$$;
revoke all on function public.helper_norm(text) from public, anon, authenticated;

/** From the shopper's browser, only words the helper did not understand. Answers one word; both limits stand only in helper_learning. */
create function public.public_helper_note(p_store text, p_kind text, p_words text) returns text
language plpgsql volatile security definer set search_path = '' as $$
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
end $$;
/** The approved answers of one store: a question as it was asked and its answer. Empty while the switch is off. */
create function public.public_helper_answers(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('q', x.words, 'a', x.answer) order by x.approved_at desc), '[]') from (
    select a.words, a.answer, a.approved_at from public.helper_answers a
    where a.store_code = p_store and a.ended_at is null and exists (select 1 from public.helper_learning l where l.only_row and l.switched_on) order by a.approved_at desc limit 200) x
$$;
revoke all on function public.public_helper_note(text, text, text), public.public_helper_answers(text) from public;
grant execute on function public.public_helper_note(text, text, text), public.public_helper_answers(text) to anon, authenticated, service_role;

/** The two lists of the last two weeks, most asked first, and the answers in use. */
create function public.owner_helper_week() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_build_object('on', l.switched_on,
    'asked', (select coalesce(jsonb_agg(to_jsonb(x) order by x.times desc, x.words), '[]') from (
      select y.store, y.kind, y.words, y.times from (
        select z.*, row_number() over (partition by z.kind order by z.times desc, z.words) as n from (
          select a.store_code as store, a.kind, max(a.words) as words, sum(a.times)::integer as times from public.helper_asked a
          where a.state = 'open' and a.week >= date_trunc('week', now() at time zone 'UTC')::date - 7 group by a.store_code, a.kind, a.norm) z) y where y.n <= 40) x),
    'answers', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'store', a.store_code, 'words', a.words, 'answer', a.answer, 'at', a.approved_at) order by a.approved_at desc), '[]') from public.helper_answers a where a.ended_at is null))
    from public.helper_learning l where l.only_row);
end $$;
create function public.owner_helper_answer(p_store text, p_words text, p_answer text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_norm text := public.helper_norm(p_words); v_id uuid; v_answer text := btrim(coalesce(p_answer, ''));
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if length(v_norm) < 2 or length(v_answer) not between 5 and 400 or v_answer ~ '[<>{}@]|https?:|www\.' then raise exception 'not_an_answer' using errcode = '22023'; end if;
  update public.helper_answers a set ended_at = now() where a.store_code = p_store and a.norm = v_norm and a.ended_at is null;
  insert into public.helper_answers(store_code, norm, words, answer, approved_by) values (p_store, v_norm, left(btrim(p_words), 160), v_answer, auth.uid()) returning id into v_id;
  update public.helper_asked a set state = 'answered' where a.store_code = p_store and a.kind = 'question' and a.norm = v_norm;
  return v_id;
end $$;
create function public.owner_helper_drop(p_store text, p_kind text, p_words text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.helper_asked a set state = 'dropped' where a.store_code = p_store and a.kind = p_kind and a.norm = public.helper_norm(p_words);
end $$;
create function public.owner_helper_end(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.helper_answers a set ended_at = now() where a.id = p_id and a.ended_at is null;
end $$;
create function public.owner_helper_switch(p_on boolean) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.helper_learning l set switched_on = coalesce(p_on, false), day_most = coalesce(l.day_most, 600 + floor(random() * 900)::integer), week_lines = coalesce(l.week_lines, 250 + floor(random() * 300)::integer), updated_at = now(), updated_by = auth.uid() where l.only_row;
  return coalesce(p_on, false);
end $$;
revoke all on function public.owner_helper_week(), public.owner_helper_answer(text, text, text), public.owner_helper_drop(text, text, text), public.owner_helper_end(uuid), public.owner_helper_switch(boolean) from public, anon;
grant execute on function public.owner_helper_week(), public.owner_helper_answer(text, text, text), public.owner_helper_drop(text, text, text), public.owner_helper_end(uuid), public.owner_helper_switch(boolean) to authenticated;

/** Every Monday: one message when the lists hold something, and what is older than eight weeks is deleted. */
create function public.helper_week_tick(p_now timestamptz default now()) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_week date := date_trunc('week', p_now at time zone 'UTC')::date - 7; q integer; p integer;
begin
  delete from public.helper_asked a where a.week < v_week - 49;
  if not exists (select 1 from public.helper_learning l where l.only_row and l.switched_on) then return 'off'; end if;
  select count(*) filter (where a.kind = 'question'), count(*) filter (where a.kind = 'product') into q, p from public.helper_asked a where a.state = 'open' and a.week = v_week;
  if q + p = 0 then return 'empty'; end if;
  if not exists (select 1 from public.owner_channel c where c.tg_user is not null) then return 'not_linked'; end if;
  perform public.owner_channel_put(p_now, 'ads_note', null, 'helper_week:' || v_week, jsonb_build_object('title', 'What customers asked last week',
    'lines', jsonb_build_array(q || ' questions the helper could not answer', p || ' products we do not have', 'To do: open /admin, Settings, "What the helper learns", and approve the answers.')));
  return 'sent';
end $$;
revoke all on function public.helper_week_tick(timestamptz) from public, anon, authenticated;
select cron.schedule('yawmiyati-helper-week', '10 7 * * 1', 'select public.helper_week_tick();');
notify pgrst, 'reload schema';
