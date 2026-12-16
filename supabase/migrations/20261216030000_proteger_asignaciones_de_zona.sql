-- Bulk editing a zone may claim unassigned hotels and release its own hotels.
-- Reassignments between zones are explicit edits made from the hotel.
create or replace function public.guardar_zona_hoteles_admin(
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
      and ((c.asociar and zona.activa and h.zona_id is null)
        or (not c.asociar and h.zona_id = zona.id));
  get diagnostics modificados = row_count;
  if modificados <> jsonb_array_length(p_cambios) then
    raise exception 'No se pudieron guardar las asignaciones. Verifica que los hoteles que agregas estén sin zona.';
  end if;
  return to_jsonb(zona);
end;
$$;
