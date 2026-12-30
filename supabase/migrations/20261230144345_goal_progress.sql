create view public.goal_progress with (security_invoker = true) as
select g.user_id, g.id, g.title, g.unit, g.target, g.deadline, g.status,
       coalesce(sum(a.quantity) filter (where lower(trim(a.unit))=lower(trim(g.unit))),0) as completed
from public.goals g
left join public.activities a on a.goal_id=g.id and a.user_id=g.user_id
group by g.id;
grant select on public.goal_progress to authenticated;
grant select, insert, update, delete on public.profiles, public.goals, public.activities, public.habits, public.habit_history, public.skills, public.tasks to authenticated;
