-- VehicleBuddy F3, 5. lépés: számlák (Billingo), naptár, VIN-lekérdezések gyorsítótára, beállítások (docs/SEMA.md)
-- Jogosultság: számla csak admin; naptár admin/sales ír, a felmérő a saját projektjeit olvassa; VIN-gyorsítótár
-- mindenkinek olvasható (csak járműadat), írni csak a szerveroldali függvény tud (service role); beállítások
-- mindenki olvassa, csak admin írja. Anon semmit.
-- A beállítások NEM tartalmazhatnak titkot (API-kulcs, jelszó): azok az Edge Function titkai (`supabase secrets`).

-- ---------- invoices: a Billingo-ban kiállított számlák nyoma (q06) ----------
create table public.invoices (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects on delete restrict,
  provider    text not null default 'billingo',
  external_id text,                                  -- a számlázó azonosítója
  number      text,                                  -- számlaszám
  status      text not null default 'draft' check (status in ('draft', 'issued', 'paid', 'void')),
  amount      numeric(12, 0) check (amount is null or amount >= 0),
  issued_at   timestamptz,
  paid_at     timestamptz,
  pdf_path    text,
  deleted     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid() references auth.users on delete set null,
  updated_by  uuid references auth.users on delete set null
);
create unique index invoices_external_uidx on public.invoices (provider, external_id) where external_id is not null;
create index invoices_project_idx on public.invoices (project_id) where not deleted;
create trigger invoices_touch before insert or update on public.invoices for each row execute function public.touch_row();

-- ---------- calendar_events ----------
create table public.calendar_events (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid references public.projects on delete cascade,
  kind            text not null check (kind in ('handover', 'viewing', 'deadline', 'other')),
  title           text,
  at              timestamptz not null,
  google_event_id text,
  deleted         boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid default auth.uid() references auth.users on delete set null,
  updated_by      uuid references auth.users on delete set null
);
create index calendar_events_at_idx on public.calendar_events (at) where not deleted;
create index calendar_events_project_idx on public.calendar_events (project_id) where not deleted;
create trigger calendar_events_touch before insert or update on public.calendar_events for each row execute function public.touch_row();

-- ---------- vin_lookups: a VIN-szolgáltató eredményének gyorsítótára (csak járműadat, nincs személyes adat) ----------
create table public.vin_lookups (
  id        bigint generated always as identity primary key,
  vin       text not null check (vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
  provider  text not null,
  at        timestamptz not null default now(),
  raw       jsonb,                                    -- a szolgáltató válasza
  mapped    jsonb,                                    -- az app mezőire leképezve
  requested_by uuid references auth.users on delete set null
);
create index vin_lookups_vin_idx on public.vin_lookups (vin, at desc);

-- ---------- settings: cégadatok, listák, funkciókapcsolók ----------
create table public.settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users on delete set null
);
create function public.settings_touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;
create trigger settings_touch before insert or update on public.settings for each row execute function public.settings_touch();
revoke execute on function public.settings_touch() from anon, authenticated, public;

-- a felhős OCR alapból KI van kapcsolva (adatvédelem: személyes adat felhős szolgáltatóhoz nem megy, a jogi egyeztetésig)
insert into public.settings (key, value) values ('feature.cloud_ocr', 'false'::jsonb);

-- ---------- jogosultság ----------
revoke all on public.invoices, public.calendar_events, public.vin_lookups, public.settings from anon;
alter table public.invoices enable row level security;
alter table public.calendar_events enable row level security;
alter table public.vin_lookups enable row level security;
alter table public.settings enable row level security;

create policy "számla: csak admin" on public.invoices
  for all to authenticated using (coalesce(public.auth_role(), '') = 'admin') with check (coalesce(public.auth_role(), '') = 'admin');

create policy "naptár olvasás" on public.calendar_events
  for select to authenticated using (not deleted and (
    coalesce(public.auth_role(), '') in ('admin', 'sales')
    or (project_id is not null and public.can_see_project(project_id))));
create policy "naptár írás: admin, sales" on public.calendar_events
  for insert to authenticated with check (coalesce(public.auth_role(), '') in ('admin', 'sales'));
create policy "naptár módosítás: admin, sales" on public.calendar_events
  for update to authenticated using (coalesce(public.auth_role(), '') in ('admin', 'sales')) with check (coalesce(public.auth_role(), '') in ('admin', 'sales'));

-- olvasás minden profillal rendelkező felhasználónak; írni csak a szerveroldali függvény (service role) tud
create policy "VIN gyorsítótár olvasás" on public.vin_lookups
  for select to authenticated using (coalesce(public.auth_role(), '') <> '');

create policy "beállítás olvasás" on public.settings
  for select to authenticated using (coalesce(public.auth_role(), '') <> '');
create policy "beállítás írás: csak admin" on public.settings
  for insert to authenticated with check (coalesce(public.auth_role(), '') = 'admin');
create policy "beállítás módosítás: csak admin" on public.settings
  for update to authenticated using (coalesce(public.auth_role(), '') = 'admin') with check (coalesce(public.auth_role(), '') = 'admin');
