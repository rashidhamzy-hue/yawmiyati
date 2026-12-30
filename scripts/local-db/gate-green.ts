// What a store in order looks like to the launch gate (docs/handoff/LAUNCH-GATE.md): the rows the real work leaves behind, line by line.
// Shared by launch-gate-sim.ts and g1-rehearsal.ts. Practice copies only.
export const gateGreen = (S: string): Record<string, string> => ({
  store: "update public.stores set catalog_release_enabled = true, checkout_enabled = false where true",
  taager_file: `delete from public.taager_sync_batches where market = '${S}'; update public.taager_catalog set synced_at = now() where market = '${S}'; insert into public.taager_sync_batches(market, country, source, completed_at, verdict) values ('${S}', 'ARE', 'taager-browser', now(), 'passed')`,
  stock_control: `update public.stock_rules set enabled = true where store_code = '${S}'`,
  night: `delete from public.brain_health where store_code = '${S}'; insert into public.brain_health(store_code, trigger, ok, results, checked_at) values ('${S}', 'schedule', true, '[{"name": "nightly price_audit", "ok": true}]', now())`,
  prices_offers: `delete from public.price_audit_runs where store_code = '${S}'; insert into public.price_audit_runs(store_code, products, flagged, result, audited_at) values ('${S}', 5, 2, '{"counts": {"stale_evidence": 2}}', now())`,
  offers_confirmed: `insert into public.taager_offer_trust(store_code, offer_type, state) select '${S}', t, 'confirmed' from unnest(array['quantity', 'second_product', 'bundle', 'sale']) t on conflict (store_code, offer_type) do update set state = 'confirmed'`,
  order_site: `insert into public.woo_site_checks(store_code, checked_at, ok, refused, hooks) values ('${S}', now(), true, false, '{"ok": true}') on conflict (store_code) do update set ok = true, refused = false, hooks = '{"ok": true}'; insert into public.watch_state(kind, store_code, at, taken_at, ok) values ('order_site', '${S}', now(), now(), true), ('dry_order', '${S}', now(), now(), true), ('pages', '${S}', now(), now(), true) on conflict (kind, store_code) do update set at = now(), ok = true, why = null, fails = 0`,
  backup: "delete from public.backup_runs where true; select public.backup_note('full', 90)",
  telegram: "update public.owner_channel set tg_user = 7, tg_chat = 7, linked_by = (select user_id from public.dashboard_members limit 1), linked_at = now() - interval '1 hour' where true; delete from public.owner_channel_outbox where true; insert into public.owner_channel_outbox(kind, dedupe, payload, sent_at, send_after) values ('launch_test', 'gate-sim', '{}', now(), now())",
  order_protection: "update public.order_copy_rule set enabled = true where true; update public.order_safety set robot_site_key = '0x4AAAAAAAtest', robot_orders = true where true",
  daily_cap: `update public.store_day_caps set per_day = 10 where store_code = '${S}'`,
  problems: "delete from public.owner_channel_problems where true",
  test_order: `delete from public.launch_windows where store_code = '${S}'; insert into public.launch_windows(store_code, opened_at, ends_at, closed_at) values ('${S}', now() - interval '9 days', now() - interval '9 days' + interval '2 hours', now() - interval '8 days');
    insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at) values ('${S}', 990001, 'AE-9900001', 'delivered', now() - interval '9 days', now()) on conflict do nothing; update public.order_tracking set status = 'delivered' where woo_order_id = 990001`,
});
/** Several statements, one after the other. */
export const eachOf = async (sql: (q: string) => Promise<unknown>, q: string) => { for (const x of q.split(/;\s*/)) if (x.trim()) await sql(x); };
