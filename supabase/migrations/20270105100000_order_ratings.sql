-- The rating of a delivered order (docs/handoff/ONE-STEP-ORDER.md): one to five and at most one sentence, asked on the
-- order's own page once its status is "delivered". Kept here, shown on no page, and told to the owner on Telegram.
-- Nobody but the service role reads the table. Nothing calls the function until a store's one-step switch is on.
create table public.order_ratings (
  store_code text not null, order_number text not null,
  stars smallint not null check (stars between 1 and 5),
  words text check (length(words) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (store_code, order_number),
  foreign key (store_code, order_number) references public.store_orders(store_code, order_number) on delete cascade
);
create index order_ratings_created on public.order_ratings(store_code, created_at desc);
alter table public.order_ratings enable row level security;
revoke all on public.order_ratings from public, anon, authenticated;
grant select, delete on public.order_ratings to service_role;

/* The customer's one call. She proves the order is hers the way the status page does: its number AND its event id, which
   only the browser that placed it holds (public_order_status, which also says where the order stands). Answers:
   'ok' = kept now, 'already' = this order was rated before (the first rating stays), 'no' = anything else, without a reason. */
create function public.public_rate_order(p_store text, p_order_number text, p_event_id uuid, p_stars integer, p_words text default null) returns text
language plpgsql volatile security definer set search_path = '' as $function$
declare v_words text; v_lines text[];
begin
  if p_stars is null or p_stars not between 1 and 5 or length(coalesce(p_words, '')) > 2000 then return 'no'; end if;
  if (public.public_order_status(p_store, p_order_number, p_event_id) ->> 'status') is distinct from 'delivered' then return 'no'; end if;
  -- One line of plain text: no line breaks, no control characters, nothing that turns the reading direction.
  v_words := nullif(btrim(left(btrim(regexp_replace(coalesce(p_words, ''), '[[:cntrl:][:space:]\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]+', ' ', 'g')), 200)), '');
  insert into public.order_ratings(store_code, order_number, stars, words) values (p_store, p_order_number, p_stars, v_words) on conflict do nothing;
  if not found then return 'already'; end if;
  -- The message can fail; the rating is kept all the same. Nothing waits for an account that is not linked yet.
  begin
    if (select c.tg_user is not null from public.owner_channel c) then
      v_lines := array['Order ' || p_order_number || ': ' || p_stars || ' of 5'];
      if v_words is not null then v_lines := v_lines || v_words; end if;
      perform public.owner_channel_put(now(), 'ads_note', p_store, 'rating:' || p_order_number, jsonb_build_object('title', 'A customer rated a delivered order', 'lines', to_jsonb(v_lines)), false);
    end if;
  exception when others then null; end;
  return 'ok';
end $function$;
revoke all on function public.public_rate_order(text, text, uuid, integer, text) from public;
grant execute on function public.public_rate_order(text, text, uuid, integer, text) to anon, authenticated, service_role;
