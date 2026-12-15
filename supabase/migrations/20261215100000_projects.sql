-- VehicleBuddy F3, 2. lépés: járművek, projektek (bizományi), pénzügy, esemény-napló (docs/SEMA.md)
-- A pilot `inspections` táblájához csak egy nullable `project_id` kerül; a szabályai nem változnak.
-- A `seller_id` / `buyer_id` FK-ja a 3. migrációban jön (contacts tábla), addig csak uuid oszlop.
-- Jogosultság (SEMA szerepkör-táblázat): admin ír mindent; sales projekteket és járműveket ír, pénzügyet nem lát;
-- inspector csak a sajátjait olvassa (felelős, vagy a projekthez tartozó felmérést ő hozta létre).

-- közös segéd: módosítási idő és -ki
create function public.touch_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

-- ---------- vehicles ----------
create table public.vehicles (
  id         uuid primary key default gen_random_uuid(),
  vin        text,
  plate      text,
  make       text,
  model      text,
  year       int,
  fuel       text,
  kw         int,
  cc         int,
  km         int,
  data       jsonb not null default '{}'::jsonb,
  deleted    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users on delete set null,
  updated_by uuid references auth.users on delete set null,
  -- ISO 3779: 17 karakter, nagybetű és szám, I / O / Q nélkül
  constraint vehicles_vin_format check (vin is null or vin ~ '^[A-HJ-NPR-Z0-9]{17}$')
);
-- egy alvázszám egy (nem törölt) járművet jelent
create unique index vehicles_vin_uidx on public.vehicles (vin) where vin is not null and not deleted;
create index vehicles_plate_idx on public.vehicles (plate);
create trigger vehicles_touch before insert or update on public.vehicles
  for each row execute function public.touch_row();

-- ---------- projects (bizományi értékesítés, 8 szakasz) ----------
create table public.projects (
  id                 uuid primary key default gen_random_uuid(),
  vehicle_id         uuid not null references public.vehicles on delete restrict,
  seller_id          uuid,                       -- tulajdonos (contacts; FK a 3. migrációban)
  buyer_id           uuid,                       -- vevő, az eladáskor (contacts; FK a 3. migrációban)
  stage              text not null default 'lead'
                       check (stage in ('lead', 'intake', 'inspection', 'prep', 'listing', 'sales', 'deal', 'closed')),
  status             text not null default 'active' check (status in ('active', 'sold', 'closed', 'cancelled')),
  owner_id           uuid references auth.users on delete set null,   -- felelős
  consignment_start  date,
  consignment_until  date,                       -- 30–60 nap a leadástól
  next_step          text,
  list_price         numeric(12, 0),
  sold_at            timestamptz,
  closed_at          timestamptz,
  deleted            boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid default auth.uid() references auth.users on delete set null,
  updated_by         uuid references auth.users on delete set null,
  constraint projects_dates check (consignment_until is null or consignment_start is null or consignment_until >= consignment_start)
);
create index projects_vehicle_idx on public.projects (vehicle_id);
create index projects_stage_idx on public.projects (stage) where not deleted;
create index projects_until_idx on public.projects (consignment_until) where status = 'active' and not deleted;
create trigger projects_touch before insert or update on public.projects
  for each row execute function public.touch_row();

-- ---------- project_finance (csak admin) ----------
create table public.project_finance (
  project_id   uuid primary key references public.projects on delete cascade,
  expert_price numeric(12, 0),                  -- szakértői ár: amit a tulaj kap a jutalék levonása előtt
  fee_kind     text check (fee_kind in ('fixed', 'percent')),
  fee_value    numeric(12, 2),                  -- fix díj (Ft) vagy százalék, a fee_kind szerint
  sale_price   numeric(12, 0),
  settlement   jsonb not null default '{}'::jsonb,   -- elszámolás a tulajjal (az A26 folyamatának tisztázása után pontosítjuk)
  settled_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid default auth.uid() references auth.users on delete set null,
  updated_by   uuid references auth.users on delete set null,
  constraint finance_percent check (fee_kind is distinct from 'percent' or (fee_value >= 0 and fee_value <= 100))
);
create trigger project_finance_touch before insert or update on public.project_finance
  for each row execute function public.touch_row();

-- ---------- project_events (napló, csak hozzáadás) ----------
create table public.project_events (
  id         bigint generated always as identity primary key,
  project_id uuid not null references public.projects on delete cascade,
  at         timestamptz not null default now(),
  by         uuid not null default auth.uid() references auth.users on delete set null,
  type       text not null,                     -- pl. 'stage', 'note', 'call'
  text       text not null default ''
);
create index project_events_project_idx on public.project_events (project_id, at desc);

-- ---------- a pilot felmérés kapcsolata (nullable, a szinkron nem változik) ----------
alter table public.inspections add column project_id uuid references public.projects on delete set null;
create index inspections_project_idx on public.inspections (project_id) where project_id is not null;

-- ---------- jogosultság (RLS) ----------
-- Alapból semmi nincs engedve a névtelennek.
revoke all on public.vehicles, public.projects, public.project_finance, public.project_events from anon;
alter table public.vehicles enable row level security;
alter table public.projects enable row level security;
alter table public.project_finance enable row level security;
alter table public.project_events enable row level security;

-- Egy felmérő a „sajátját” látja: ahol ő a felelős, vagy a projekthez tartozó felmérést ő hozta létre.
-- security definer: az `inspections` szabályaitól és a projects RLS-től függetlenül, körkörös hivatkozás nélkül.
create function public.can_see_project(pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case public.auth_role()
    when 'admin' then true
    when 'sales' then true
    when 'inspector' then exists (
      select 1 from public.projects p
      where p.id = pid and not p.deleted and (
        p.owner_id = auth.uid()
        or exists (select 1 from public.inspections i where i.project_id = p.id and i.created_by = auth.uid())))
    else false end
$$;
revoke all on function public.can_see_project(uuid) from public;
grant execute on function public.can_see_project(uuid) to authenticated;

create policy "projects olvasás" on public.projects
  for select to authenticated using (public.can_see_project(id) or (public.auth_role() in ('admin', 'sales')));
create policy "projects írás: admin, sales" on public.projects
  for insert to authenticated with check (public.auth_role() in ('admin', 'sales'));
create policy "projects módosítás: admin, sales" on public.projects
  for update to authenticated using (public.auth_role() in ('admin', 'sales')) with check (public.auth_role() in ('admin', 'sales'));

create policy "vehicles olvasás" on public.vehicles
  for select to authenticated using (
    public.auth_role() in ('admin', 'sales')
    or (public.auth_role() = 'inspector' and exists (select 1 from public.projects p where p.vehicle_id = vehicles.id and public.can_see_project(p.id))));
create policy "vehicles írás: admin, sales" on public.vehicles
  for insert to authenticated with check (public.auth_role() in ('admin', 'sales'));
create policy "vehicles módosítás: admin, sales" on public.vehicles
  for update to authenticated using (public.auth_role() in ('admin', 'sales')) with check (public.auth_role() in ('admin', 'sales'));

create policy "pénzügy: csak admin" on public.project_finance
  for all to authenticated using (public.auth_role() = 'admin') with check (public.auth_role() = 'admin');

create policy "napló olvasás" on public.project_events
  for select to authenticated using (public.can_see_project(project_id));
create policy "napló írás" on public.project_events
  for insert to authenticated with check (by = auth.uid() and public.can_see_project(project_id));
-- törlés / módosítás nincs: a naplót nem lehet átírni; a puha törlés (`deleted`) csak projekten és járművön van
