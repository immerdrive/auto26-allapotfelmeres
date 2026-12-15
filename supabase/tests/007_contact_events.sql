-- Ellenőrzés az `auto26-dev` projekten (NEM éleshez). Minden visszagördül. Kitalált adatok.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@example.invalid'),
 ('00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','s@example.invalid'),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','i1@example.invalid');
update public.profiles set role='admin' where user_id='00000000-0000-0000-0000-0000000000a1';
update public.profiles set role='sales' where user_id='00000000-0000-0000-0000-0000000000c3';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',true);
insert into public.contacts (id, kind, name) values ('c1c1c1c1-0000-0000-0000-000000000001','lead','Teszt Érdeklődő');
insert into public.contact_events (contact_id, type, text) values ('c1c1c1c1-0000-0000-0000-000000000001','inquiry','Érdeklődés');
do $$ declare n int; begin
  begin insert into public.contact_events (contact_id, type) values ('c1c1c1c1-0000-0000-0000-000000000001','ismeretlen'); assert false, 'rossz típus át ment'; exception when check_violation then null; end;
  begin insert into public.contact_events (contact_id, type, by) values ('c1c1c1c1-0000-0000-0000-000000000001','note','00000000-0000-0000-0000-0000000000c3'); assert false, 'más nevében írt'; exception when insufficient_privilege then null; end;
  update public.contact_events set text = 'átírva'; get diagnostics n = row_count; assert n = 0, 'a történet átírható';
  delete from public.contact_events; get diagnostics n = row_count; assert n = 0, 'a történet törölhető';
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}',true);
do $$ begin assert (select count(*) from public.contact_events) = 1, 'sales olvas'; end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}',true);
do $$ begin
  assert (select count(*) from public.contact_events) = 0, 'felmérő nem olvas';
  begin insert into public.contact_events (contact_id, type) values ('c1c1c1c1-0000-0000-0000-000000000001','note'); assert false, 'felmérő írt'; exception when insufficient_privilege then null; end;
end $$;
reset role; set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$ begin begin perform 1 from public.contact_events; assert false, 'anon olvasott'; exception when insufficient_privilege then null; end; end $$;
rollback;
