-- A held order in Telegram with too few pieces left: only the button under the question with the figures sends it anyway (session 36, docs/handoff/ORDER-NEVER-LOST.md, 7).
-- Before, the second of two quick taps on the first "Yes" counted as the answer to that question, which the owner had not seen yet.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 90); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$v_info jsonb; v_res jsonb;$o$, $n$v_info jsonb; v_res jsonb; v_anyway boolean := false;$n$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$  select x into ch from jsonb_array_elements(t.choices) x where x->>'key' = p_choice;
$o$, $n$  -- Too few pieces were left and the owner was asked with the figures: that question has a button of its own. Every other button of the
  -- message is an older one. Pressed again within ten seconds it is the same tap twice and changes nothing; later it only asks again.
  if t.handler = 'order_queue' and a.payload ? 'short' then
    if p_choice = 'released_anyway' and coalesce(p_sure, false) then v_anyway := true; p_choice := 'released';
    elsif p_choice = 'released' and p_sure and (a.payload->>'short_at')::timestamptz > p_now - interval '10 seconds' then return v_info || jsonb_build_object('state', 'repeat');
    else update public.owner_actions x set payload = x.payload - 'short' - 'short_at' where x.id = a.id; end if;
  end if;
  select x into ch from jsonb_array_elements(t.choices) x where x->>'key' = p_choice;
$n$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$v_res := public.brain_order_queue_decide(a.store_code, q.id, p_choice, a.payload ? 'short'); perform set_config('ym.owner_via', '', true);
    -- Too few pieces are left: asked once more, with the figures. The next "yes" sends it anyway.
    if v_res ? 'short' then
      update public.owner_actions x set payload = x.payload || jsonb_build_object('short', v_res->'short') where x.id = a.id; perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true);
      return v_info || jsonb_build_object('state', 'ask', 'choice', p_choice, 'label',$o$, $n$v_res := public.brain_order_queue_decide(a.store_code, q.id, p_choice, v_anyway); perform set_config('ym.owner_via', '', true);
    -- Too few pieces are left: asked once more, with the figures. Only that question's own button ("released_anyway") sends it anyway.
    if v_res ? 'short' then
      update public.owner_actions x set payload = x.payload || jsonb_build_object('short', v_res->'short', 'short_at', p_now) where x.id = a.id; perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true);
      return v_info || jsonb_build_object('state', 'ask', 'choice', 'released_anyway', 'label',$n$);
notify pgrst, 'reload schema';
