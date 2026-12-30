create table public.journal_backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null check (jsonb_typeof(payload) = 'object')
);
alter table public.journal_backups enable row level security;
revoke all on public.journal_backups from anon, public;
grant select, insert, update, delete on public.journal_backups to authenticated;
create policy own_journal_backup on public.journal_backups
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
