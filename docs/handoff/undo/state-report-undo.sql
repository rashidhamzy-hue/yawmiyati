-- Undo of 20270112140000_state_report.sql (30 Dec 2026). Nothing reads the report but people, so nothing else changes.
drop function if exists public.store_state_report(text);
