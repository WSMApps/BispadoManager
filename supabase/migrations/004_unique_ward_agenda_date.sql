do $$
begin
  if exists (
    select 1
    from public.sacramental_agendas
    group by lower(btrim(ward)), meeting_date
    having count(*) > 1
  ) then
    raise exception 'Duplicate sacramental agendas exist for the same ward and date. Resolve duplicates before applying this migration.';
  end if;
end;
$$;

create unique index if not exists sacramental_agendas_ward_date_key
  on public.sacramental_agendas (lower(btrim(ward)), meeting_date);
