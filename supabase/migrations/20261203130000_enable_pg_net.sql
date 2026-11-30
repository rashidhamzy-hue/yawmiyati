-- Session 6: the database's HTTP client. The scheduler functions (nightly daily loop since session 3, and now the build
-- runner and the smoke test) call the edge functions with net.http_post, but the pg_net extension was never switched on
-- in this project: every scheduled call quietly did nothing ("schema net does not exist" was swallowed), which is why
-- the daily loop only ever ran when the owner pressed the button, and builds only moved while /admin was open.
create extension if not exists pg_net;
