-- Undo of 20270120120000_ad_lists.sql. Before running it, make sure public.ad_list_sent is empty: a row there is a person a platform
-- still holds, and she must be taken off that platform first.
do $$ begin if exists (select 1 from public.ad_list_sent) then raise exception 'ad_list_sent is not empty: take these people off the platforms first'; end if; end $$;
drop trigger ad_list_tick_ended on public.customer_consents;
drop function public.ad_list_tick_ended();
drop function public.owner_ad_lists();
drop function public.ad_list_night(text, timestamptz);
drop function public.ad_list_people(text, timestamptz);
drop table public.ad_list_sent;
drop table public.ad_list_rule;
