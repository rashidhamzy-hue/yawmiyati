-- Session 8 (3 Dec 2026): failed background calls are counted where the daily brief can read them.
--
-- The scheduler calls the brain's functions over HTTP (pg_net). A call that times out or dies (3 Dec: a rewrite batch of
-- 20 pages ended with 546 WORKER_RESOURCE_LIMIT) leaves its only trace in net._http_response, which nothing read: the
-- job row says "succeeded" because sending the request succeeded. This function reports those answers for the last
-- hours so the daily loop can put them in the brief ("background_calls"). Server only.
create or replace function public.background_call_failures(p_hours integer default 24)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'hours', greatest(1, least(coalesce(p_hours, 24), 168)),
    'calls', count(*),
    'failed', count(*) filter (where r.timed_out or r.error_msg is not null or r.status_code is null or r.status_code >= 400),
    'by_status', coalesce((select jsonb_object_agg(k, n) from (
        select case when x.timed_out then 'timed_out' when x.status_code is null then 'no_answer' else x.status_code::text end as k, count(*) as n
          from net._http_response x
         where x.created >= now() - make_interval(hours => greatest(1, least(coalesce(p_hours, 24), 168)))
           and (x.timed_out or x.error_msg is not null or x.status_code is null or x.status_code >= 400)
         group by 1) s), '{}'::jsonb),
    'latest', (select jsonb_build_object('at', y.created, 'status', y.status_code, 'timed_out', y.timed_out,
                                         'detail', left(coalesce(y.error_msg, y.content, ''), 200))
                 from net._http_response y
                where y.created >= now() - make_interval(hours => greatest(1, least(coalesce(p_hours, 24), 168)))
                  and (y.timed_out or y.error_msg is not null or y.status_code is null or y.status_code >= 400)
                order by y.created desc limit 1))
    from net._http_response r
   where r.created >= now() - make_interval(hours => greatest(1, least(coalesce(p_hours, 24), 168)))
$$;
revoke all on function public.background_call_failures(integer) from public, anon, authenticated;
grant execute on function public.background_call_failures(integer) to service_role;
