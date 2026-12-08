update public.settlements
set currency_code = 'BDT'
where (currency_code is null or upper(currency_code) = 'USD')
  and created_at < '2026-12-08T19:00:00.000Z';

update public.expenses
set currency_code = 'BDT'
where (currency_code is null or upper(currency_code) = 'USD')
  and created_at < '2026-12-08T19:00:00.000Z';
