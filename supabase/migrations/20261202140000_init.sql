-- Auto26 állapotfelmérő – kezdeti séma
-- Egy felmérés = egy sor; a teljes űrlap JSON-ban (data), a fotók a Storage-ban
-- (photos bucket, útvonal: <felmérés id>/<sha1>.jpg), a JSON-ban csak az útvonaluk.
-- Hozzáférés: csak bejelentkezett felhasználó (a felmérők közös állományon dolgoznak).

create table public.inspections (
  id          text primary key,                 -- a kliens által generált azonosító
  plate       text,                             -- rendszám (listázáshoz, kereséshez)
  data        jsonb not null default '{}'::jsonb,
  updated     bigint not null default 0,        -- kliens oldali módosítási idő (ms), ütközésnél ez dönt
  deleted     boolean not null default false,   -- puha törlés, hogy a többi eszköz is értesüljön
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid() references auth.users on delete set null,
  updated_by  uuid references auth.users on delete set null
);

create index inspections_updated_idx on public.inspections (updated desc);

create function public.inspections_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger inspections_touch before insert or update on public.inspections
  for each row execute function public.inspections_touch();

alter table public.inspections enable row level security;

create policy "Bejelentkezett felhasználó olvashat" on public.inspections
  for select to authenticated using (true);
create policy "Bejelentkezett felhasználó létrehozhat" on public.inspections
  for insert to authenticated with check (true);
create policy "Bejelentkezett felhasználó módosíthat" on public.inspections
  for update to authenticated using (true) with check (true);
-- valódi törlés nincs (deleted = true jelzi)

-- fotók: privát bucket, csak JPEG, max. 5 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg']);

create policy "Fotók olvasása bejelentkezve" on storage.objects
  for select to authenticated using (bucket_id = 'photos');
create policy "Fotók feltöltése bejelentkezve" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos');
