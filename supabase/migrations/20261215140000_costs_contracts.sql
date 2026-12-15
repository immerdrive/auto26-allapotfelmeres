-- VehicleBuddy F3, 4. lépés: költségek (munkalap), szerződés-sablonok, szerződések, hirdetések (docs/SEMA.md)
-- Jogosultság: költség csak admin; sablonok admin ír, admin/sales olvas; szerződés és hirdetés admin/sales.
-- A felmérő ezekhez nem fér hozzá. Mindenhol: anon semmit (táblák és függvények is), puha törlés, módosítás-követés.
-- Megjegyzés: a szerződés szövege (body) és mezői személyes adatot tartalmaznak (név, cím, okmányszám), mert a
-- szerződésnek jogilag tartalmaznia kell őket; ezek a 90 napos okmányadat-törlés után is megmaradnak (a szerződés
-- megőrzési ideje a q11 jogi egyeztetés tárgya), ezért csak admin/sales éri el.

-- ---------- costs: munkalap, felkészítés költségei (csak admin) ----------
create table public.costs (
  id               uuid primary key default gen_random_uuid(),
  project_id       uuid not null references public.projects on delete cascade,
  type             text not null check (char_length(btrim(type)) > 0),   -- a lista az A26 beállítása (settings), itt szabad szöveg + „Egyéb”
  amount           numeric(12, 0) not null check (amount >= 0),
  note             text,
  invoice_path     text,                                                  -- R2 útvonal, opcionális (q09)
  charged_to_owner boolean not null default false,                        -- levonják-e a tulaj kifizetéséből (A26-tól tisztázandó)
  incurred_on      date not null default current_date,
  deleted          boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid default auth.uid() references auth.users on delete set null,
  updated_by       uuid references auth.users on delete set null
);
create index costs_project_idx on public.costs (project_id) where not deleted;
create trigger costs_touch before insert or update on public.costs for each row execute function public.touch_row();

-- ---------- templates: az A26 jóváhagyott szerződés-szövegei (adat, nem kód) ----------
create table public.templates (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('consignment', 'sale', 'settlement')),
  name       text not null,
  body       text not null,                       -- a szöveg, {{mező}} helyőrzőkkel
  fields     jsonb not null default '[]'::jsonb,  -- a kitöltendő mezők leírása
  version    int not null default 1,
  active     boolean not null default true,
  deleted    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users on delete set null,
  updated_by uuid references auth.users on delete set null
);
create trigger templates_touch before insert or update on public.templates for each row execute function public.touch_row();

-- ---------- contracts: bizományi (leadáskor), adásvételi (eladáskor), elszámolás ----------
create table public.contracts (
  id               uuid primary key default gen_random_uuid(),
  project_id       uuid not null references public.projects on delete restrict,
  kind             text not null check (kind in ('consignment', 'sale', 'settlement')),
  template_id      uuid references public.templates on delete set null,
  template_version int,
  seller_id        uuid references public.contacts on delete set null,
  buyer_id         uuid references public.contacts on delete set null,
  fields           jsonb not null default '{}'::jsonb,
  body             text,                           -- a kitöltött szöveg PÉLDÁNYA: a sablon későbbi módosítása nem írja át
  pdf_path         text,
  status           text not null default 'draft' check (status in ('draft', 'final', 'signed', 'void')),
  signed_at        timestamptz,
  deleted          boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid default auth.uid() references auth.users on delete set null,
  updated_by       uuid references auth.users on delete set null,
  -- véglegesítéshez: bizományi / elszámolás eladó nélkül, adásvételi vevő nélkül nem lehet
  constraint contracts_parties check (
    status = 'draft'
    or (kind = 'sale' and buyer_id is not null)
    or (kind in ('consignment', 'settlement') and seller_id is not null)),
  constraint contracts_signed check (status <> 'signed' or signed_at is not null)
);
create index contracts_project_idx on public.contracts (project_id) where not deleted;
create trigger contracts_touch before insert or update on public.contracts for each row execute function public.touch_row();

-- aláírt szerződés nem módosítható (csak érvényteleníthető): a jogi szöveg és a felek nem írhatók át utólag
create function public.contracts_lock_signed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'signed' and (
       new.body is distinct from old.body or new.fields is distinct from old.fields or new.kind <> old.kind
    or new.project_id <> old.project_id or new.seller_id is distinct from old.seller_id
    or new.buyer_id is distinct from old.buyer_id or new.template_id is distinct from old.template_id
    or new.signed_at is distinct from old.signed_at or new.deleted is distinct from old.deleted
    or (new.status <> 'signed' and new.status <> 'void')) then
    raise exception 'Aláírt szerződés nem módosítható (csak érvényteleníthető)' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger contracts_lock before update on public.contracts for each row execute function public.contracts_lock_signed();

-- ---------- listings: hirdetések (a Chrome-bővítmény ebből dolgozik) ----------
create table public.listings (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects on delete cascade,
  portal       text not null,                      -- pl. 'hasznaltauto' (az A26 beállítása szerint)
  text         text,
  extras       jsonb not null default '{}'::jsonb,
  status       text not null default 'draft' check (status in ('draft', 'published', 'withdrawn')),
  external_url text,
  published_at timestamptz,
  deleted      boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid default auth.uid() references auth.users on delete set null,
  updated_by   uuid references auth.users on delete set null
);
create index listings_project_idx on public.listings (project_id) where not deleted;
create trigger listings_touch before insert or update on public.listings for each row execute function public.touch_row();

-- ---------- jogosultság ----------
revoke all on public.costs, public.templates, public.contracts, public.listings from anon;
alter table public.costs enable row level security;
alter table public.templates enable row level security;
alter table public.contracts enable row level security;
alter table public.listings enable row level security;

-- coalesce: a névtelennek nincs szerepköre (null), és `null in (...)` nem igaz, de a „nem engedett” ágat is így védjük
create policy "költség: csak admin" on public.costs
  for all to authenticated using (coalesce(public.auth_role(), '') = 'admin') with check (coalesce(public.auth_role(), '') = 'admin');

create policy "sablon olvasás: admin, sales" on public.templates
  for select to authenticated using (coalesce(public.auth_role(), '') in ('admin', 'sales') and not deleted);
create policy "sablon írás: csak admin" on public.templates
  for insert to authenticated with check (coalesce(public.auth_role(), '') = 'admin');
create policy "sablon módosítás: csak admin" on public.templates
  for update to authenticated using (coalesce(public.auth_role(), '') = 'admin') with check (coalesce(public.auth_role(), '') = 'admin');

create policy "szerződés olvasás: admin, sales" on public.contracts
  for select to authenticated using (coalesce(public.auth_role(), '') in ('admin', 'sales') and not deleted);
create policy "szerződés írás: admin, sales" on public.contracts
  for insert to authenticated with check (coalesce(public.auth_role(), '') in ('admin', 'sales'));
create policy "szerződés módosítás: admin, sales" on public.contracts
  for update to authenticated using (coalesce(public.auth_role(), '') in ('admin', 'sales')) with check (coalesce(public.auth_role(), '') in ('admin', 'sales'));

create policy "hirdetés: admin, sales" on public.listings
  for all to authenticated using (coalesce(public.auth_role(), '') in ('admin', 'sales')) with check (coalesce(public.auth_role(), '') in ('admin', 'sales'));
-- törlés a szerződésen és a sablonon nincs (puha törlés: deleted); a szerződés törlése aláírás után egyébként is tiltott

-- a trigger-függvény ne legyen hívható kliensből (a Supabase alapból az anon-nak is ad futtatási jogot)
revoke execute on function public.contracts_lock_signed() from anon, authenticated, public;
