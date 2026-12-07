create function public.asignar_regimenes_hoteles(p_hotel_ids bigint[], p_regimen_ids bigint[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoteles integer;
  v_asignaciones integer;
begin
  if (select auth.uid()) is null
     or not coalesce((select public.es_administrador_actual() or public.has_permission('hoteles.edit')), false) then
    raise exception 'No tienes permiso para editar hoteles' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_hotel_ids), 0) = 0 or coalesce(cardinality(p_regimen_ids), 0) = 0 then
    raise exception 'Selecciona al menos un hotel y un régimen';
  end if;

  -- Bloquea los hoteles en el mismo orden para evitar duplicados al asignar en paralelo.
  perform id from public.hoteles where id = any(p_hotel_ids) order by id for update;
  get diagnostics v_hoteles = row_count;
  if v_hoteles <> (select count(*) from (select distinct unnest(p_hotel_ids)) hoteles) then
    raise exception 'Uno de los hoteles seleccionados ya no existe';
  end if;

  if exists (
    select 1 from unnest(p_regimen_ids) as elegido(id)
    where not exists (select 1 from public.regimen where id = elegido.id)
  ) then
    raise exception 'Uno de los regímenes seleccionados ya no existe';
  end if;

  insert into public.regimen_hotel (hotel_id, regimen_id)
  select hotel.id, elegido.id
  from public.hoteles hotel
  cross join (select distinct unnest(p_regimen_ids) as id) elegido
  where hotel.id = any(p_hotel_ids)
    and hotel.regimen_id is distinct from elegido.id
    and not exists (
      select 1 from public.regimen_hotel asignado
      where asignado.hotel_id = hotel.id and asignado.regimen_id = elegido.id
    );
  get diagnostics v_asignaciones = row_count;
  return v_asignaciones;
end;
$$;

create function public.cambiar_regimenes_hotel(
  p_hotel_id bigint, p_regimen_ids bigint[], p_principal bigint,
  p_regimen_ids_originales bigint[], p_principal_original bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_principal bigint;
  v_regimen_ids bigint[];
begin
  if (select auth.uid()) is null
     or not coalesce((select public.es_administrador_actual() or public.has_permission('hoteles.edit')), false) then
    raise exception 'No tienes permiso para editar hoteles' using errcode = '42501';
  end if;

  select regimen_id into v_principal from public.hoteles where id = p_hotel_id for update;
  if not found then
    raise exception 'El hotel ya no existe';
  end if;

  v_regimen_ids := array(
    select asignado.regimen_id from public.regimen_hotel asignado where asignado.hotel_id = p_hotel_id
    union
    select v_principal where v_principal is not null
    order by 1
  );
  if v_principal is distinct from p_principal_original
     or v_regimen_ids is distinct from array(select distinct unnest(p_regimen_ids_originales) order by 1) then
    raise exception 'Los regímenes cambiaron. Cierra esta ventana, actualiza el listado y vuelve a intentarlo';
  end if;

  if exists (
    select 1 from unnest(p_regimen_ids) as elegido(id)
    where not exists (select 1 from public.regimen where id = elegido.id)
  ) then
    raise exception 'Uno de los regímenes seleccionados ya no existe';
  end if;
  if p_principal is not null and not coalesce(p_principal = any(p_regimen_ids), false) then
    raise exception 'El régimen principal debe estar entre los regímenes seleccionados';
  end if;

  update public.hoteles set regimen_id = p_principal
    where id = p_hotel_id and regimen_id is distinct from p_principal;

  delete from public.regimen_hotel
    where hotel_id = p_hotel_id and not coalesce(regimen_id = any(p_regimen_ids), false);

  insert into public.regimen_hotel (hotel_id, regimen_id)
  select p_hotel_id, elegido.id
  from (select distinct unnest(p_regimen_ids) as id) elegido
  where not exists (
    select 1 from public.regimen_hotel asignado
    where asignado.hotel_id = p_hotel_id and asignado.regimen_id = elegido.id
  );
end;
$$;

revoke all on function public.asignar_regimenes_hoteles(bigint[], bigint[]) from public, anon;
revoke all on function public.cambiar_regimenes_hotel(bigint, bigint[], bigint, bigint[], bigint) from public, anon;
grant execute on function public.asignar_regimenes_hoteles(bigint[], bigint[]) to authenticated;
grant execute on function public.cambiar_regimenes_hotel(bigint, bigint[], bigint, bigint[], bigint) to authenticated;
