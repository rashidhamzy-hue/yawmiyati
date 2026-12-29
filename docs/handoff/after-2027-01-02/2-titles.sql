-- PREPARED, NOT APPLIED (owner, 28 Dec 2026, item 9). Run it with Staging SQL after the 29 December corrections (docs/handoff/corrections-2/6-sa-2.sql): it expects the pictures
-- those leave behind, and leaves the product out if its page, build or main picture is another one by then (the answer names the reason).
-- sa 16279: the tube in the picture names cica only; green clay stands nowhere on it, so it leaves the title.
select public.brain_apply_corrections('sa', '[{"product_id": 16279, "listing_id": "a56233ef-c4d4-4859-8190-bd03f9ba3496", "was_page": "daefe9fa4c4fc792b49280948eeea3f4", "was_build": "7167224a81ce54751fef44f9b6175fcb", "was_main": "9acc70d5-4b8c-434a-82a5-34d9db77cebc.png", "content": {"title": "غسول الوجه الرغوي بالسيكا 150 مل"}}]'::jsonb);
