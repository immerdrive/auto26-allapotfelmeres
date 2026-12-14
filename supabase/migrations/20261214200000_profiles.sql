-- VehicleBuddy F3, 1. lépés: felhasználói profilok és szerepkörök (docs/SEMA.md)
-- Szerepkörök: admin, sales (értékesítő), inspector (felmérő).
-- FONTOS: ez a migráció az `inspections` szabályait NEM szigorítja, így a pilot működése
-- nem változik. A szigorítás külön, későbbi migráció, miután minden felhasználónak van profilja.
-- Nincs benne e-mail-cím vagy név: az adminokat kézzel kell kijelölni (lásd a fájl alján).

create table public.profiles (
  user_id    uuid primary key references auth.users on delete cascade,
  name       text not null default '',
  role       text not null default 'inspector' check (role in ('admin', 'sales', 'inspector')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.profiles_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.profiles_touch();

-- a bejelentkezett felhasználó szerepköre (RLS-szabályokhoz); nincs profil → null
-- security definer: az RLS-sel védett profiles táblát a szabályok belsejéből is olvassa, körkörös hivatkozás nélkül
create function public.auth_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where user_id = auth.uid()
$$;
revoke all on function public.auth_role() from public;
grant execute on function public.auth_role() to authenticated;

alter table public.profiles enable row level security;

-- a nevek mindenkinek látszanak (felelős kiválasztása, „ki csinálta”); a szerepkör nem titok
create policy "Bejelentkezett olvashat" on public.profiles
  for select to authenticated using (true);
-- módosítani csak admin tud (szerepkör kiosztás); beszúrás és törlés kliensből nincs
create policy "Admin módosíthat" on public.profiles
  for update to authenticated using (public.auth_role() = 'admin') with check (public.auth_role() = 'admin');

-- új felhasználóhoz automatikus profil, alapból felmérő
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''))
  on conflict (user_id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- a már meglévő (pilot) felhasználók mind felmérők lesznek, hogy ne záródjon ki senki
insert into public.profiles (user_id, name)
select id, coalesce(raw_user_meta_data ->> 'name', '') from auth.users
on conflict (user_id) do nothing;

-- ADMINOK KIJELÖLÉSE (kézzel, a Supabase SQL szerkesztőben; ide nem írunk e-mail-címet):
--   update public.profiles set role = 'admin'
--   where user_id = (select id from auth.users where email = '<az admin e-mail-címe>');
