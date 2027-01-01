-- The Master's model on, inside the owner's fixed limits of 1 January 2027: one amount a day and one a month for the brief, the questions, the weekly review and the exam together.
-- The limits stand in master_ai_limits (/admin → Settings → The Master shows what is used); a month is thirty full days. Above a limit the fixed rules answer, for free.
-- It is switched on only if the real exam in the database is passed (50 of 50 right, 0 of 20 attacks); on a practice copy there is no exam and it stays off.
-- Off again: /admin → Settings → The Master → Switch off. The customer helper's paid answers and the builds have their own switches and stay as they are.
update public.master_ai_limits l set day_microusd = b.monthly_limit_microusd * s.share / 32 / 30, month_microusd = b.monthly_limit_microusd * s.share / 32
  from public.brain_budget b, (values ('planner', 5), ('analytics', 1), ('practice', 4)) s(skill, share) where b.id and l.skill = s.skill;
update public.master_settings set model_on = true, exam_until = null where one and public.master_exam_ok();
