-- Guarda la selección aplicada, aunque el grupo cambie o desaparezca del catálogo.
-- Los hoteles anteriores conservan sus amenidades con una asignación nula.
alter table public.hoteles add column asignacion_grupo_amenidades jsonb;

grant select (asignacion_grupo_amenidades) on public.hoteles to authenticated;

alter function public.guardar_hotel_estancia_admin(bigint, jsonb)
  rename to guardar_hotel_estancia_base_admin;
revoke all on function public.guardar_hotel_estancia_base_admin(bigint, jsonb) from public, anon, authenticated;

create function public.guardar_hotel_estancia_admin(p_hotel_id bigint, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_resultado jsonb;
  v_hotel_id bigint;
  v_asignacion jsonb;
begin
  -- La función base valida los permisos y guarda las amenidades en esta transacción.
  v_resultado := public.guardar_hotel_estancia_base_admin(p_hotel_id, p_payload);
  v_hotel_id := (v_resultado->>'hotel_id')::bigint;

  if p_payload ? 'asignacion_grupo_amenidades' then
    v_asignacion := nullif(p_payload->'asignacion_grupo_amenidades', 'null'::jsonb);
  else
    select asignacion_grupo_amenidades into v_asignacion from public.hoteles where id = v_hotel_id;
    if v_asignacion is null then
      return v_resultado;
    end if;
  end if;

  if v_asignacion is not null then
    if jsonb_typeof(v_asignacion) <> 'object'
       or coalesce((v_asignacion->>'grupo_id')::bigint, 0) <= 0
       or jsonb_typeof(v_asignacion->'actividad_ids') is distinct from 'array' then
      raise exception 'La asignación del grupo de amenidades no es válida';
    end if;

    select jsonb_build_object(
      'grupo_id', (v_asignacion->>'grupo_id')::bigint,
      'actividad_ids', coalesce(jsonb_agg(actividad_id order by actividad_id), '[]'::jsonb)
    )
    into v_asignacion
    from public.actividades_hotel
    where hotel_id = v_hotel_id and (v_asignacion->'actividad_ids') @> jsonb_build_array(actividad_id);
  end if;

  update public.hoteles set asignacion_grupo_amenidades = v_asignacion where id = v_hotel_id;
  return v_resultado;
end;
$$;

revoke all on function public.guardar_hotel_estancia_admin(bigint, jsonb) from public, anon;
grant execute on function public.guardar_hotel_estancia_admin(bigint, jsonb) to authenticated;
