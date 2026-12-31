-- Takes 20270123110000_stock_control_on_ae.sql back, as "Switch off" in /admin does. Refused by the database while the store takes orders (ordering_open).
update public.stock_rules set enabled = false, changed_at = now() where store_code = 'ae' and enabled;
delete from public.stock_steps where store_code = 'ae'; delete from public.stock_counts where store_code = 'ae' and lock_pieces is null; delete from public.stock_parts where store_code = 'ae';
select public.stock_mark('ae');
