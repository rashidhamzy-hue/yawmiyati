-- Undo of 20270121090000_customer_reminders.sql. The queue goes with it; ticks and records are not touched.
drop function public.owner_customer_reminders();
drop function public.customer_reminder_stop(uuid, timestamptz);
drop function public.customer_reminder_claim(uuid, timestamptz);
drop function public.customer_reminders_due(text, integer, timestamptz);
drop function public.customer_reminders_month(text, text, timestamptz);
drop function public.customer_reminder_back(text, text, timestamptz);
drop function public.customer_reminders_plan(text, timestamptz);
drop function public.reminder_hour_open(text, timestamptz);
drop function public.customer_reminder_product(text, text);
drop function public.customer_reminder_ticked(text, text);
drop table public.customer_reminders;
drop table public.reminder_hours;
drop table public.reminder_rule;
