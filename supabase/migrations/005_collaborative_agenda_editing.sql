drop policy if exists "Users can update their own agendas in their ward" on public.sacramental_agendas;
drop policy if exists "Ward members can update ward agendas" on public.sacramental_agendas;

alter table public.sacramental_agendas
  add column if not exists version bigint not null default 1;

create or replace function public.update_sacramental_agenda_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = clock_timestamp();
  new.version = old.version + 1;
  return new;
end;
$$;

create policy "Ward members can update ward agendas"
  on public.sacramental_agendas
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.user_ward_settings as settings
      join public.wards as ward on ward.id = settings.ward_id
      where settings.user_id = (select auth.uid())
        and lower(btrim(ward.name)) = lower(btrim(sacramental_agendas.ward))
    )
  )
  with check (
    exists (
      select 1
      from public.user_ward_settings as settings
      join public.wards as ward on ward.id = settings.ward_id
      where settings.user_id = (select auth.uid())
        and lower(btrim(ward.name)) = lower(btrim(sacramental_agendas.ward))
    )
  );

revoke update on public.sacramental_agendas from authenticated;
grant update (form_data, meeting_date) on public.sacramental_agendas to authenticated;
