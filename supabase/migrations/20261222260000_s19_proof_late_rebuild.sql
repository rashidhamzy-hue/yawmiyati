-- Session 19: the proof the owner asked for. Applied by hand while a live check of the Saudi store runs.
-- Puts the Saudi prepared answer in the state of 11:43 UTC: past its planned moment, with a change waiting 10 minutes.
-- Under the old rules every visitor would now compute the whole store. The minute job rebuilds it at its next tick.
-- Changes no product, price or offer.
update public.public_snapshot set valid_until = now() - interval '1 minute' where store_code = 'sa';
insert into public.public_snapshot_changes(at, soft, store_code) values (now() - interval '10 minutes', false, 'sa');
