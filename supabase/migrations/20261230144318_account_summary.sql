create function public.account_summary(start_day date, end_day date)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Authentication required'; end if;
  if start_day is null or end_day is null or end_day < start_day then raise exception 'Invalid reporting period'; end if;
  return jsonb_build_object(
    'active_goals',(select count(*) from public.goals where user_id=owner_id and status='active'),
    'completed_goals',(select count(*) from public.goals where user_id=owner_id and status='completed'),
    'skills',(select count(*) from public.skills where user_id=owner_id),
    'daily',coalesce((select jsonb_agg(to_jsonb(d) order by day) from (
        select activity_date as day, count(*) as records,
          sum(case when lower(trim(unit)) in ('minute','minutes','min') then quantity
                   when lower(trim(unit)) in ('hour','hours','h') then quantity*60 end)
          filter (where lower(trim(kind))='study') as study_minutes
        from public.activities where user_id=owner_id and activity_date between start_day and end_day group by activity_date
    ) d),'[]'::jsonb),
    'due_tasks',(select count(*) from public.tasks where user_id=owner_id and deadline between start_day and end_day),
    'completed_tasks',(select count(*) from public.tasks where user_id=owner_id and deadline between start_day and end_day and status='completed')
  );
end $$;
revoke all on function public.account_summary(date,date) from public;
grant execute on function public.account_summary(date,date) to authenticated;
