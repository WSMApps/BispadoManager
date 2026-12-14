create table if not exists public.user_ward_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ward_id uuid not null references public.wards (id) on delete restrict,
  updated_at timestamptz not null default now()
);

alter table public.user_ward_settings enable row level security;

drop policy if exists "Users can read their own ward setting" on public.user_ward_settings;
create policy "Users can read their own ward setting"
  on public.user_ward_settings
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own ward setting" on public.user_ward_settings;
create policy "Users can create their own ward setting"
  on public.user_ward_settings
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own ward setting" on public.user_ward_settings;
create policy "Users can update their own ward setting"
  on public.user_ward_settings
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.user_ward_settings from public, anon, authenticated;
grant select, insert, update on public.user_ward_settings to authenticated;

drop policy if exists "Users can read their own agendas" on public.sacramental_agendas;
drop policy if exists "Users can create their own agendas" on public.sacramental_agendas;
drop policy if exists "Users can update their own agendas" on public.sacramental_agendas;
drop policy if exists "Ward members can read ward agendas" on public.sacramental_agendas;
create policy "Ward members can read ward agendas"
  on public.sacramental_agendas
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.user_ward_settings as settings
      join public.wards as ward on ward.id = settings.ward_id
      where settings.user_id = (select auth.uid())
        and lower(btrim(ward.name)) = lower(btrim(sacramental_agendas.ward))
    )
  );

drop policy if exists "Ward members can create their own agendas" on public.sacramental_agendas;
create policy "Ward members can create their own agendas"
  on public.sacramental_agendas
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.user_ward_settings as settings
      join public.wards as ward on ward.id = settings.ward_id
      where settings.user_id = (select auth.uid())
        and lower(btrim(ward.name)) = lower(btrim(sacramental_agendas.ward))
    )
  );

drop policy if exists "Users can update their own agendas in their ward" on public.sacramental_agendas;
create policy "Users can update their own agendas in their ward"
  on public.sacramental_agendas
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.user_ward_settings as settings
      join public.wards as ward on ward.id = settings.ward_id
      where settings.user_id = (select auth.uid())
        and lower(btrim(ward.name)) = lower(btrim(sacramental_agendas.ward))
    )
  )
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.user_ward_settings as settings
      join public.wards as ward on ward.id = settings.ward_id
      where settings.user_id = (select auth.uid())
        and lower(btrim(ward.name)) = lower(btrim(sacramental_agendas.ward))
    )
  );
