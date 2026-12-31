-- Undo of 20270125100000_helper_learns.sql: both lists and the answers the owner approved are deleted. Before running it, set HELPER_LEARNS to false
-- (src/lib/store/helper-learns.ts) and deploy, and copy the answers in use if they are wanted later.
select cron.unschedule('yawmiyati-helper-week');
drop function public.helper_week_tick(timestamptz);
drop function public.owner_helper_switch(boolean);
drop function public.owner_helper_end(uuid);
drop function public.owner_helper_drop(text, text, text);
drop function public.owner_helper_answer(text, text, text);
drop function public.owner_helper_week();
drop function public.public_helper_answers(text);
drop function public.public_helper_note(text, text, text);
drop function public.helper_norm(text);
drop table public.helper_answers;
drop table public.helper_asked;
drop table public.helper_learning;
notify pgrst, 'reload schema';
