-- 30 December 2026. After the pictures came back, the price audit named five of the returned products: the cheapest seller on
-- file was read 23 to 30 days ago, too long ago to trust. The owner wants no new price flag, so these five go off sale again
-- until their market price is read anew. Their pictures stay approved. Back on sale afterwards: set paused to null in a migration.
update public.brain_listings b
   set paused = jsonb_build_object('at', now(), 'by', 'brain', 'kind', 'market_price',
                'reason', 'The market price on file is more than three weeks old (price audit, 30 Dec 2026): off sale until it is read again. The picture is solved.'),
       updated_at = now()
 where b.extras ? 'picture_step' and b.paused is null
   and (b.store_code, b.taager_product_id) in (('eg', 18838), ('sa', 13170), ('sa', 15590), ('sa', 16375), ('sa', 18473));
