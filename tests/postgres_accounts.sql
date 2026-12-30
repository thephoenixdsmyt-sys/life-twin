-- Run on a disposable database with the migrations applied and a local auth.uid() shim.
begin;
insert into auth.users values ('00000000-0000-0000-0000-000000000010'),('00000000-0000-0000-0000-000000000020');
set local role authenticated;
set local test.uid='00000000-0000-0000-0000-000000000010';
insert into public.profiles(id,degree,study_minutes) values(auth.uid(),'BCA',60);
insert into public.goals(id,user_id,title,category,deadline,target,unit) values('00000000-0000-0000-0000-000000000030',auth.uid(),'Reading','Personal','2027-01-01',100,'pages');
insert into public.activities(user_id,goal_id,kind,quantity,unit,activity_date) values(auth.uid(),'00000000-0000-0000-0000-000000000030','Read',14,'Pages','2026-12-14');
do $$begin if (select completed from public.goal_progress) is distinct from 14 then raise exception 'progress aggregation failed';end if;end$$;
set local test.uid='00000000-0000-0000-0000-000000000020';
do $$begin
 if exists(select from public.goal_progress) or exists(select from public.profiles) then raise exception 'cross-account read';end if;
 begin
 insert into public.activities(user_id,goal_id,kind,quantity,unit,activity_date) values(auth.uid(),'00000000-0000-0000-0000-000000000030','Read',1,'pages',current_date);
 raise exception 'cross-account goal link accepted';
 exception when foreign_key_violation then null; end;
end$$;
rollback;
