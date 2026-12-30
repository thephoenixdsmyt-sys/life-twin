alter table public.profiles
  add column existing_skills text,
  add column desired_skills text,
  add column timetable text,
  add column commute_minutes integer check (commute_minutes between 0 and 1440),
  add column study_minutes integer check (study_minutes between 0 and 1440),
  add column personal_goals text,
  add column preferred_routine text;
