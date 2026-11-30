-- 30 Nov 2026: a retirement the owner approved was undone minutes later. "Approve all" retired 15 listings, then
-- published the same build's approved pages again, and brain_publish_approved_core re-published the retired ones too.
-- From now on, approving a retirement also withdraws the product's approval in every build of that store, so no
-- publish path can bring it back. Then the owner's 15 approved retirements of 30 Nov are applied again, as decided.

create or replace function public.brain_daily_decide(p_store text, p_ids uuid[], p_decision text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p record; n integer := 0; retired integer := 0; adds jsonb := '[]'::jsonb;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  for p in select * from public.brain_daily_proposals x where x.store_code = p_store and x.status = 'proposed' and (p_ids is null or x.id = any(p_ids)) for update loop
    if p_decision = 'approved' and p.kind = 'retire_product' then
      update public.country_listings l set status = 'suspended'
       where l.store_code = p_store and l.id::text = p.ref and l.status = 'published'
         and exists (select 1 from public.brain_listings b where (b.store_code, b.listing_id) = (l.store_code, l.id));
      if found then retired := retired + 1; end if;
      update public.brain_product_analysis a set owner_decision = 'rejected'
       where a.store_code = p_store and a.owner_decision = 'approved'
         and a.product_id in (select b.taager_product_id from public.brain_listings b where b.store_code = p_store and b.listing_id::text = p.ref);
    elsif p_decision = 'approved' and p.kind = 'add_product' then
      adds := adds || jsonb_build_array(coalesce((p.data->>'product_id')::bigint, 0));
    end if;
    update public.brain_daily_proposals set status = case when p_decision = 'approved' and p.kind = 'retire_product' then 'done' else p_decision end,
           decided_by = auth.uid(), decided_at = now() where id = p.id;
    n := n + 1;
  end loop;
  return jsonb_build_object('decided', n, 'retired', retired, 'add_product_ids', adds, 'decision', p_decision);
end $$;
revoke all on function public.brain_daily_decide(text, uuid[], text) from public, anon;
grant execute on function public.brain_daily_decide(text, uuid[], text) to authenticated;

-- Apply again every retirement the owner approved (status 'done'), exactly as decided.
update public.brain_product_analysis a set owner_decision = 'rejected'
  from public.brain_daily_proposals p join public.brain_listings b on b.store_code = p.store_code and b.listing_id::text = p.ref
 where p.kind = 'retire_product' and p.status = 'done' and a.store_code = p.store_code and a.product_id = b.taager_product_id and a.owner_decision = 'approved';
update public.country_listings l set status = 'suspended'
  from public.brain_daily_proposals p
 where p.kind = 'retire_product' and p.status = 'done' and l.store_code = p.store_code and l.id::text = p.ref and l.status = 'published'
   and exists (select 1 from public.brain_listings b where (b.store_code, b.listing_id) = (l.store_code, l.id));
