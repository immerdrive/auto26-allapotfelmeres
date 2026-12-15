-- Javítás a 3. migrációhoz: a naplózó függvények szerepkör-ellenőrzése névtelen hívónál (auth_role() = null)
-- nem dobott hibát, mert `null not in (...)` nem igaz; és a Supabase alapból az `anon` szerepkörnek is ad
-- futtatási jogot az új függvényekre (a `revoke ... from public` ezt nem veszi el).

create or replace function public.open_contact_documents(p_contact uuid) returns public.contact_documents
language plpgsql security definer set search_path = '' as $$
declare r public.contact_documents;
begin
  if coalesce(public.auth_role(), '') not in ('admin', 'sales') then
    raise exception 'Nincs jogosultság az okmányadatokhoz' using errcode = '42501';
  end if;
  select * into r from public.contact_documents where contact_id = p_contact;
  insert into public.access_log (user_id, table_name, row_id, action)
  values (auth.uid(), 'contact_documents', p_contact::text, 'read');
  return r;
end $$;

create or replace function public.save_contact_documents(p_contact uuid, p_fields jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.auth_role(), '') not in ('admin', 'sales') then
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

-- a névtelen (anon) szerepkör egyik függvényt se futtathatja
revoke execute on function public.auth_role(), public.can_see_project(uuid), public.can_see_contact(uuid),
  public.open_contact_documents(uuid), public.save_contact_documents(uuid, jsonb), public.purge_contact_documents(int)
  from anon, public;
-- a bejelentkezettek megtartják, amit eddig is kaptak (a purge továbbra is csak az ütemezőé)
grant execute on function public.auth_role(), public.can_see_project(uuid), public.can_see_contact(uuid),
  public.open_contact_documents(uuid), public.save_contact_documents(uuid, jsonb) to authenticated;
