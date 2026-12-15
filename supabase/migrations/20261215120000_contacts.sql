-- VehicleBuddy F3, 3. lépés: ügyfelek, okmányadatok (személyes adat), hozzáférés-napló (docs/SEMA.md)
-- Személyes adat: a `contact_documents` táblához SENKINEK nincs közvetlen hozzáférése (sem olvasás, sem írás);
-- csak a naplózó, security definer függvényeken át érhető el, mert a Postgres a SELECT-et nem tudja triggerrel naplózni.
-- Az okmánykép NEM tárolódik; itt csak a kiolvasott, ellenőrzött adat van.
-- Döntések (2026-12-15): (1) az adat egyszerű szövegként tárolódik, a védelem az RLS + a naplózó függvények
-- (oszlopszintű titkosítás a q27 jogi egyeztetése után, ha kell); (2) a lezárt projekt ügyfelének okmányadata
-- a lezárás után 90 nappal automatikusan törlődik (purge_contact_documents), a szerződés PDF marad;
-- (3) a Dashboard közvetlen SQL-hozzáférése nem naplózódik: szervezési védelem (két ember, 2FA), lásd docs/SEMA.md.

-- ---------- contacts: eladók (tulajdonosok), vevők, érdeklődők ----------
create table public.contacts (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('seller', 'buyer', 'lead')),
  name       text not null,
  phone      text,
  email      text,
  source     text,                      -- honnan jött (hirdetés, ajánlás, …)
  status     text,
  next_step  text,
  data       jsonb not null default '{}'::jsonb,
  deleted    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users on delete set null,
  updated_by uuid references auth.users on delete set null
);
create index contacts_kind_idx on public.contacts (kind) where not deleted;
create index contacts_name_idx on public.contacts (lower(name));
create trigger contacts_touch before insert or update on public.contacts
  for each row execute function public.touch_row();

-- a 2. migrációban még csak uuid volt: most jön az FK
alter table public.projects add constraint projects_seller_fk foreign key (seller_id) references public.contacts on delete set null;
alter table public.projects add constraint projects_buyer_fk foreign key (buyer_id) references public.contacts on delete set null;

-- ---------- project_contacts: melyik érdeklődő melyik autó iránt ----------
create table public.project_contacts (
  project_id uuid not null references public.projects on delete cascade,
  contact_id uuid not null references public.contacts on delete cascade,
  interest   text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users on delete set null,
  primary key (project_id, contact_id)
);
create index project_contacts_contact_idx on public.project_contacts (contact_id);

-- ---------- contact_documents: az okmányokból kiolvasott adat (személyes) ----------
create table public.contact_documents (
  contact_id      uuid primary key references public.contacts on delete cascade,
  birth_name      text,
  mother_name     text,
  birth_place     text,
  birth_date      date,
  id_number       text,                 -- személyi / okmányszám
  address         text,
  address_card_no text,                 -- lakcímkártya száma
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  updated_by      uuid references auth.users on delete set null
);

-- ---------- access_log: ki nyitott meg / írt személyes adatot ----------
create table public.access_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  user_id    uuid references auth.users on delete set null,
  table_name text not null,
  row_id     text not null,
  action     text not null                -- 'read' | 'write'
);
create index access_log_row_idx on public.access_log (table_name, row_id, at desc);
create index access_log_user_idx on public.access_log (user_id, at desc);

-- ---------- jogosultság ----------
revoke all on public.contacts, public.project_contacts, public.contact_documents, public.access_log from anon;
-- a két érzékeny tábla: a bejelentkezett felhasználónak sincs közvetlen joga (csak a függvényeken át)
revoke all on public.contact_documents from authenticated;
revoke all on public.access_log from authenticated;
grant select on public.access_log to authenticated;   -- csak admin látja (policy), módosítani nem lehet

alter table public.contacts enable row level security;
alter table public.project_contacts enable row level security;
alter table public.contact_documents enable row level security;   -- szabály nélkül: kliensből semmi
alter table public.access_log enable row level security;

-- Felmérő: csak azokat az ügyfeleket látja, akik a saját projektjeinek eladói / vevői.
create function public.can_see_contact(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case public.auth_role()
    when 'admin' then true
    when 'sales' then true
    when 'inspector' then exists (
      select 1 from public.projects p
      where (p.seller_id = cid or p.buyer_id = cid) and public.can_see_project(p.id))
    else false end
$$;
revoke all on function public.can_see_contact(uuid) from public;
grant execute on function public.can_see_contact(uuid) to authenticated;

create policy "contacts olvasás" on public.contacts
  for select to authenticated using (not deleted and public.can_see_contact(id));
create policy "contacts írás: admin, sales" on public.contacts
  for insert to authenticated with check (public.auth_role() in ('admin', 'sales'));
create policy "contacts módosítás: admin, sales" on public.contacts
  for update to authenticated using (public.auth_role() in ('admin', 'sales')) with check (public.auth_role() in ('admin', 'sales'));

create policy "project_contacts: admin, sales" on public.project_contacts
  for all to authenticated using (public.auth_role() in ('admin', 'sales')) with check (public.auth_role() in ('admin', 'sales'));

create policy "napló olvasás: csak admin" on public.access_log
  for select to authenticated using (public.auth_role() = 'admin');

-- ---------- naplózó hozzáférés a személyes adathoz ----------
-- Olvasás: csak admin / sales; minden megnyitás naplózódik (ki, mikor, melyik ügyfél).
create function public.open_contact_documents(p_contact uuid) returns public.contact_documents
language plpgsql security definer set search_path = '' as $$
declare r public.contact_documents;
begin
  if public.auth_role() not in ('admin', 'sales') then
    raise exception 'Nincs jogosultság az okmányadatokhoz' using errcode = '42501';
  end if;
  select * into r from public.contact_documents where contact_id = p_contact;
  insert into public.access_log (user_id, table_name, row_id, action)
  values (auth.uid(), 'contact_documents', p_contact::text, 'read');
  return r;   -- ha nincs adat: minden mezője null
end $$;
revoke all on function public.open_contact_documents(uuid) from public;
grant execute on function public.open_contact_documents(uuid) to authenticated;

-- Írás: a kiolvasott / begépelt adat mentése (részleges frissítés: csak a megadott kulcsok változnak); ez is naplózódik.
create function public.save_contact_documents(p_contact uuid, p_fields jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.auth_role() not in ('admin', 'sales') then
    raise exception 'Nincs jogosultság az okmányadatokhoz' using errcode = '42501';
  end if;
  if not exists (select 1 from public.contacts where id = p_contact and not deleted) then
    raise exception 'Ismeretlen ügyfél' using errcode = '23503';
  end if;
  insert into public.contact_documents as d (contact_id, birth_name, mother_name, birth_place, birth_date, id_number, address, address_card_no, updated_by)
  values (p_contact, p_fields ->> 'birth_name', p_fields ->> 'mother_name', p_fields ->> 'birth_place',
          nullif(p_fields ->> 'birth_date', '')::date, p_fields ->> 'id_number', p_fields ->> 'address', p_fields ->> 'address_card_no', auth.uid())
  on conflict (contact_id) do update set
    birth_name      = case when p_fields ? 'birth_name' then p_fields ->> 'birth_name' else d.birth_name end,
    mother_name     = case when p_fields ? 'mother_name' then p_fields ->> 'mother_name' else d.mother_name end,
    birth_place     = case when p_fields ? 'birth_place' then p_fields ->> 'birth_place' else d.birth_place end,
    birth_date      = case when p_fields ? 'birth_date' then nullif(p_fields ->> 'birth_date', '')::date else d.birth_date end,
    id_number       = case when p_fields ? 'id_number' then p_fields ->> 'id_number' else d.id_number end,
    address         = case when p_fields ? 'address' then p_fields ->> 'address' else d.address end,
    address_card_no = case when p_fields ? 'address_card_no' then p_fields ->> 'address_card_no' else d.address_card_no end,
    updated_at = now(), updated_by = auth.uid();
  insert into public.access_log (user_id, table_name, row_id, action)
  values (auth.uid(), 'contact_documents', p_contact::text, 'write');
end $$;
revoke all on function public.save_contact_documents(uuid, jsonb) from public;
grant execute on function public.save_contact_documents(uuid, jsonb) to authenticated;

-- ---------- megőrzés: a lezárt projektek ügyfeleinek okmányadata p_days nap után törlődik ----------
-- Törlődik, ha az ügyfélnek van projektje, MINDEGYIK le van zárva (closed_at), és a legutóbbi lezárás
-- p_days napnál régebbi. Az ügyfél és a napló marad (a törlés is naplózódik: action = 'purge').
-- Ütemezetten fut (pg_cron); kliensből nem hívható.
create function public.purge_contact_documents(p_days int default 90) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  with due as (
    select d.contact_id
    from public.contact_documents d
    where exists (select 1 from public.projects p where p.seller_id = d.contact_id or p.buyer_id = d.contact_id)
      and not exists (select 1 from public.projects p
                      where (p.seller_id = d.contact_id or p.buyer_id = d.contact_id)
                        and (p.closed_at is null or p.closed_at > now() - make_interval(days => p_days)))
  ), gone as (
    delete from public.contact_documents d using due where d.contact_id = due.contact_id returning d.contact_id
  ), logged as (
    insert into public.access_log (user_id, table_name, row_id, action)
    select null, 'contact_documents', contact_id::text, 'purge' from gone returning 1
  )
  select count(*) into n from logged;
  return n;
end $$;
revoke all on function public.purge_contact_documents(int) from public, anon, authenticated;

-- naponta 03:15-kor (UTC); ha a pg_cron nem érhető el, a migráció nem bukik el, a törlést kézzel kell ütemezni
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('purge-contact-documents', '15 3 * * *', 'select public.purge_contact_documents(90)');
exception when others then
  raise notice 'A pg_cron ütemezés nem sikerült (%): ütemezd kézzel a purge_contact_documents(90) függvényt', sqlerrm;
end $$;
