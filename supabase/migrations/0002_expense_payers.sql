alter table if exists public.expenses
  add column if not exists payers jsonb not null default '[]'::jsonb;
