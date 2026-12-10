-- Session 11 (10 Dec 2026): Saudi reached about 645 products and three nightly steps (reprice_rules, price_audit,
-- store_check) were cancelled by the 8-second statement limit that edge-function calls inherit from the API's
-- connection role ("authenticator"). store_check_core alone takes about 6.4 s for Saudi; any other load pushes it
-- over. The service role (used only by the edge functions and workflows, never by a visitor's browser) gets a
-- 60-second limit of its own; visitors' roles (anon, authenticated) keep theirs. The API reloads its role settings.
alter role service_role set statement_timeout = '60s';
notify pgrst, 'reload config';
