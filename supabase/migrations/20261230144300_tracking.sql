create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text, degree text, academic_year smallint check (academic_year > 0),
  career_role text, timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy own_profile on public.profiles for all to authenticated using (id=auth.uid()) with check (id=auth.uid());
create table public.goals (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title))>0), category text not null, deadline date not null,
  target numeric not null check(target>0), unit text not null, priority int not null default 2 check(priority between 1 and 3),
  status text not null default 'active' check(status in ('active','paused','completed')),
  created_at timestamptz not null default now(), unique(id,user_id)
);
create table public.activities (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  goal_id uuid, activity_date date not null, kind text not null, quantity numeric not null check(quantity>=0),
  unit text not null, created_at timestamptz not null default now(),
  foreign key(goal_id,user_id) references public.goals(id,user_id) on delete set null (goal_id)
);
create table public.habits (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  title text not null, frequency text not null check(frequency in ('daily','weekly')), target int not null check(target>0),
  created_at timestamptz not null default now(), unique(id,user_id)
);
create table public.habit_history (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  habit_id uuid not null, day date not null, completions int not null check(completions>=0),
  foreign key(habit_id,user_id) references public.habits(id,user_id) on delete cascade, unique(habit_id,day)
);
do $$
declare t text;
begin
  foreach t in array array['goals','activities','habits','habit_history'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid())',t);
    execute format('create index on public.%I (user_id)',t);
  end loop;
end $$;
