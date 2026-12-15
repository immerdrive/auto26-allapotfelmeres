-- Ellenőrzés az `auto26-dev` projekten (NEM éleshez): psql / SQL szerkesztő. Minden visszagördül.
-- Kitalált felhasználók, nem valódi adatok.
begin;
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teszt-admin@example.invalid', '{"name":"Teszt Admin"}'),
       ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teszt-felmero@example.invalid', '{"name":"Teszt Felmérő"}');

do $$ begin
  assert (select role from public.profiles where user_id = '00000000-0000-0000-0000-0000000000b2') = 'inspector', 'új felhasználó alapból felmérő';
  assert (select name from public.profiles where user_id = '00000000-0000-0000-0000-0000000000b2') = 'Teszt Felmérő', 'név átvétele';
end $$;

update public.profiles set role = 'admin' where user_id = '00000000-0000-0000-0000-0000000000a1';

-- felmérőként: lát mindenkit, de nem módosíthat
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
do $$
declare n int;
begin
  assert public.auth_role() = 'inspector', 'auth_role felmérő';
  assert (select count(*) from public.profiles) >= 2, 'olvasás';
  update public.profiles set role = 'admin' where user_id = '00000000-0000-0000-0000-0000000000b2';
  get diagnostics n = row_count;
  assert n = 0, 'felmérő nem emelheti magát adminná';
  assert (select role from public.profiles where user_id = '00000000-0000-0000-0000-0000000000b2') = 'inspector', 'szerepkör nem változott';
end $$;

-- adminként: módosíthat
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$
declare n int;
begin
  assert public.auth_role() = 'admin', 'auth_role admin';
  update public.profiles set role = 'sales' where user_id = '00000000-0000-0000-0000-0000000000b2';
  get diagnostics n = row_count;
  assert n = 1, 'admin módosíthat';
end $$;
rollback;
