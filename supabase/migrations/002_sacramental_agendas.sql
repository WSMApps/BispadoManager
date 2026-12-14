create table if not exists public.sacramental_agendas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  ward text not null check (char_length(btrim(ward)) between 2 and 80),
  meeting_date date not null,
  form_data jsonb not null check (jsonb_typeof(form_data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists sacramental_agendas_owner_date_idx
  on public.sacramental_agendas (user_id, meeting_date desc, updated_at desc);

create or replace function public.update_sacramental_agenda_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists sacramental_agendas_updated_at on public.sacramental_agendas;
create trigger sacramental_agendas_updated_at
  before update on public.sacramental_agendas
  for each row
  execute function public.update_sacramental_agenda_timestamp();

revoke all on function public.update_sacramental_agenda_timestamp() from public, anon, authenticated;

alter table public.sacramental_agendas enable row level security;

drop policy if exists "Users can read their own agendas" on public.sacramental_agendas;
create policy "Users can read their own agendas"
  on public.sacramental_agendas
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own agendas" on public.sacramental_agendas;
create policy "Users can create their own agendas"
  on public.sacramental_agendas
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own agendas" on public.sacramental_agendas;
create policy "Users can update their own agendas"
  on public.sacramental_agendas
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.sacramental_agendas from public, anon, authenticated;
grant select, insert, update on public.sacramental_agendas to authenticated;
