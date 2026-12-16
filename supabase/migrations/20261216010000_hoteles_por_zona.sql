-- A change in membership alone does not require rewriting every hotel in the zone.
drop trigger actualizar_zona_hoteles on public.catalogo_zonas;
create trigger actualizar_zona_hoteles after update of nombre, activa on public.catalogo_zonas
  for each row when (old.nombre is distinct from new.nombre or old.activa is distinct from new.activa)
  execute function public.actualizar_zona_hoteles();

create function public.hoteles_para_zona_admin(p_destino_id bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public.es_administrador_actual() or public.has_permission('destinos.edit'), false) then
    raise insufficient_privilege using message = 'No tienes permiso para editar destinos.';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(hotel) order by hotel.nombre, hotel.id), '[]'::jsonb)
    from (
      select h.id, h.activo, h.zona_id, z.nombre as zona,
        coalesce(nullif(btrim(t.nombre_hotel), ''), 'Hotel #' || h.id) as nombre
      from public.hoteles h
      left join public.hotel_traducciones t on t.hotel_id = h.id and t.idioma_id = 1
      left join public.catalogo_zonas z on z.id = h.zona_id
      where h.catalogo_destino_id = p_destino_id
    ) hotel
  );
end;
$$;

-- Apply only explicit changes, checking the previous assignment to avoid stale writes.
create function public.guardar_zona_hoteles_admin(
  p_destino_id bigint, p_zona_id bigint, p_nombre text, p_activa boolean, p_cambios jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  zona public.catalogo_zonas%rowtype;
  modificados integer;
begin
  if not coalesce(public.es_administrador_actual() or public.has_permission('destinos.edit'), false) then
    raise insufficient_privilege using message = 'No tienes permiso para editar destinos.';
  end if;
  if p_zona_id is null then
    insert into public.catalogo_zonas(catalogo_destino_id, nombre, activa)
      values(p_destino_id, p_nombre, p_activa) returning * into zona;
  else
    update public.catalogo_zonas set nombre = p_nombre, activa = p_activa
      where id = p_zona_id and catalogo_destino_id = p_destino_id returning * into zona;
    if not found then raise exception 'La zona ya no está disponible en este destino.'; end if;
  end if;

  update public.hoteles h
    set zona_id = case when c.asociar then zona.id else null end
    from jsonb_to_recordset(p_cambios) as c(id bigint, zona_id bigint, asociar boolean)
    where h.id = c.id and h.catalogo_destino_id = p_destino_id
      and h.zona_id is not distinct from c.zona_id
      and ((c.asociar and zona.activa) or (not c.asociar and h.zona_id = zona.id));
  get diagnostics modificados = row_count;
  if modificados <> jsonb_array_length(p_cambios) then
    raise exception 'Cambió la asignación de hoteles. Vuelve a abrir la zona para actualizar la lista.';
  end if;
  return to_jsonb(zona);
end;
$$;

revoke all on function public.hoteles_para_zona_admin(bigint),
  public.guardar_zona_hoteles_admin(bigint,bigint,text,boolean,jsonb) from public, anon;
grant execute on function public.hoteles_para_zona_admin(bigint),
  public.guardar_zona_hoteles_admin(bigint,bigint,text,boolean,jsonb) to authenticated;
