-- Induló hirdetési ár, vállalt bizomány-időtartam (30 / 60 / 90 nap), és az eladónak visszaadott autók.
-- Séma-változás: csak oszlopok és a status-megszorítás bővítése a `projects` táblán; a jogosultság (RLS) NEM változik
-- (a projects írását ma is csak admin / sales végzi, az új oszlopokra ugyanez vonatkozik).
-- Visszaállás: lásd a fájl végén.

alter table public.projects
  add column start_price      numeric(12, 0),                                          -- az induló hirdetési ár (a mostani: list_price)
  add column consignment_days smallint check (consignment_days in (30, 60, 90)),       -- a vállalt időtartam
  add column returned_at      timestamptz,                                             -- mikor adtuk vissza az eladónak
  add column return_by        text check (return_by in ('seller', 'auto26')),          -- ki döntött: az eladó vagy az Auto26
  add column return_reason    text,                                                    -- ok (az Auto26 listájából; a lista a `settings`-ben szerkeszthető)
  add column return_note      text;                                                    -- szabad megjegyzés (személyes adatot ne tartalmazzon)

alter table public.projects drop constraint projects_status_check;
alter table public.projects add constraint projects_status_check
  check (status in ('active', 'sold', 'closed', 'cancelled', 'returned'));

-- a visszaadott projekt le van zárva: a lezárás ideje (a személyes okmányadat 90 napos törlésének kezdete), a döntés és az idő kötelező
alter table public.projects add constraint projects_returned_check
  check (status <> 'returned' or (returned_at is not null and return_by is not null and closed_at is not null and stage = 'closed'));

-- Visszaállás (ha kell): a visszaadott projektek előbb `status = 'closed'`-ra állítandók, majd
--   alter table public.projects drop constraint projects_returned_check;
--   alter table public.projects drop constraint projects_status_check;
--   alter table public.projects add constraint projects_status_check check (status in ('active', 'sold', 'closed', 'cancelled'));
--   alter table public.projects drop column start_price, drop column consignment_days, drop column returned_at, drop column return_by, drop column return_reason, drop column return_note;
