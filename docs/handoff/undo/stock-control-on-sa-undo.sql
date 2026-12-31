-- Takes 20270121100000_stock_control_on_sa.sql back, as "Switch off" in /admin does. Refused by the database while the store takes orders (ordering_open).
update public.stock_rules set enabled = false, changed_at = now() where store_code = 'sa' and enabled;
delete from public.stock_steps where store_code = 'sa'; delete from public.stock_counts where store_code = 'sa' and lock_pieces is null; delete from public.stock_parts where store_code = 'sa';
select public.stock_mark('sa');
