-- VehicleBuddy F4: az ügyfelek (érdeklődők, vevők, eladók) kapcsolattörténete – idővonal az ügyféllapon.
-- Csak hozzáadható napló (nem módosítható, nem törölhető), admin / sales éri el, a felmérő nem.
-- Az `anon` semmit; nincs új függvény.

create table public.contact_events (
  id         bigint generated always as identity primary key,
  contact_id uuid not null references public.contacts on delete cascade,
  at         timestamptz not null default now(),
  by         uuid not null default auth.uid() references auth.users on delete set null,
  type       text not null check (type in ('inquiry', 'call', 'visit', 'offer', 'callback', 'note', 'email')),
  text       text not null default ''
);
create index contact_events_contact_idx on public.contact_events (contact_id, at desc);

revoke all on public.contact_events from anon;
alter table public.contact_events enable row level security;

create policy "kapcsolattörténet olvasás: admin, sales" on public.contact_events
  for select to authenticated using (coalesce(public.auth_role(), '') in ('admin', 'sales'));
create policy "kapcsolattörténet írás: admin, sales" on public.contact_events
  for insert to authenticated with check (by = auth.uid() and coalesce(public.auth_role(), '') in ('admin', 'sales'));
-- módosítás és törlés nincs: a történet nem írható át
