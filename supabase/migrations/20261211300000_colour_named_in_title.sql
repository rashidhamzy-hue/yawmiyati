-- 5 Dec 2026: a colour choice only where each colour is named in its own product's title.
-- The Umrah hooded abaya's "WHITE" SKU had only photos of a light-grey abaya; its writer, who saw them, did not call it
-- white, but the colour chip (taken from Taager's SKU) said «أبيض» beside grey photos. A product joins a colour group
-- only when its Arabic title names the colour its SKU carries (the writer saw the photos); otherwise it is a card of
-- its own, as before.
create or replace function public.colour_in_title(p_colour text, p_title text) returns boolean
language sql immutable set search_path to '' as $$
  select coalesce(p_title ~ (case p_colour
    when 'black' then '(أسود|سوداء|السوداء|الأسود)' when 'white' then '(أبيض|بيضاء|البيضاء|الأبيض)'
    when 'red' then '(أحمر|حمراء|الحمراء|الأحمر)' when 'blue' then '(أزرق|زرقاء|الزرقاء|الأزرق)'
    when 'pink' then '(زهري|وردي|زهرية|وردية)' when 'grey' then '(رمادي|رمادية)' when 'beige' then '(بيج)'
    when 'brown' then '(بني|بنية)' when 'green' then '(أخضر|خضراء|الخضراء|الأخضر)' when 'gold' then '(ذهبي|ذهبية)'
    when 'silver' then '(فضي|فضية)' when 'purple' then '(بنفسجي|بنفسجية)' when 'navy' then '(كحلي|كحلية)' end), false)
$$;
revoke all on function public.colour_in_title(text, text) from public, anon, authenticated;

do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.store_colour_rows(text)'::regprocedure);
  n := replace(d, $a$     where st.hidden_reason is null and m is not null),$a$,
                  $a$     where st.hidden_reason is null and m is not null
       and public.colour_in_title(case lower(m[2]) when 'gray' then 'grey' else lower(m[2]) end, st.title)),$a$);
  if n = d then raise exception 'store_colour_rows patch did not apply'; end if;
  execute n;
end $patch$;
