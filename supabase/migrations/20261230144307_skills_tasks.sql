create table public.skills (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title))>0), level text not null check(level in ('Beginner','Developing','Proficient','Advanced')),
  created_at timestamptz not null default now()
);
create table public.tasks (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title))>0), deadline date not null,
  status text not null default 'planned' check(status in ('planned','completed')), created_at timestamptz not null default now()
);
alter table public.skills enable row level security;
alter table public.tasks enable row level security;
create policy own_skills on public.skills for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy own_tasks on public.tasks for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create index on public.skills(user_id);
create index on public.tasks(user_id);
