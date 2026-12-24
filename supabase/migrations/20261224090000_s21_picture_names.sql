-- Session 21 (24 Dec 2026, owner: "fix the photo file-name problem"): a publish took only pictures named `<uuid>.jpg` in small letters.
-- Products whose photos have capital endings (.PNG, .JPG), old names with an encoded space (01MSSS99%201.png) or Taager's old storage
-- address were refused with `no_pictures` (eg 1091) or lost photos (om 11665). The same names are accepted by media-url.ts, which the
-- storefront and the functions use; apply this only after that code is deployed, because an older storefront refuses such a name.
do $$
declare
  d text := pg_get_functiondef('public.brain_publish_approved_core(text, uuid)'::regprocedure);
  old_re constant text := $q$'^https://media\.taager\.com/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpe?g|png|webp))$'$q$;
  new_re constant text := $q$'^https://(?:media\.taager\.com|tager-uploads\.s3\.eu-central-1\.amazonaws\.com)/((?![Ss]tudio-)[A-Za-z0-9](?:[A-Za-z0-9_-]|%20){5,119}\.(?:[Jj][Pp][Ee]?[Gg]|[Pp][Nn][Gg]|[Ww][Ee][Bb][Pp]))$'$q$;
begin
  if (length(d) - length(replace(d, old_re, ''))) / length(old_re) <> 2 then
    raise exception 'brain_publish_approved_core: expected the picture rule twice';
  end if;
  execute replace(d, old_re, new_re);
end $$;
