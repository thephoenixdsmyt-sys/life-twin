create table public.life_twin_journal_backups (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload)='object' and payload ? 'ciphertext' and payload ? 'salt' and payload ? 'iv')
);
alter table public.life_twin_journal_backups enable row level security;
revoke all on public.life_twin_journal_backups from anon, public, authenticated;
grant select, insert, update, delete on public.life_twin_journal_backups to authenticated;
create policy own_life_twin_backup on public.life_twin_journal_backups for all to authenticated
using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
