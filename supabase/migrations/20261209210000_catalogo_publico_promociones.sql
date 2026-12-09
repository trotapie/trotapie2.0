alter table public.promociones
  add column categoria text,
  add constraint promociones_categoria_check check (categoria in (
    'hoteles', 'vuelos', 'tours', 'parques', 'circuitos', 'cruceros', 'fechas_especiales'
  )),
  drop constraint promociones_check;

update public.promociones set categoria = 'hoteles' where hotel_id is not null;

-- Keep the same public catalog even when the visitor has an admin session.
create view public.promociones_vigentes with (security_invoker = true) as
select id, categoria, imagen_principal, precio_promocional, precio_anterior,
       descuento_porcentaje, moneda, vigencia_desde, vigencia_hasta, viaje_desde, viaje_hasta
from public.promociones
where publicada and current_date between vigencia_desde and vigencia_hasta;

revoke all on public.promociones_vigentes from public, anon, authenticated;
grant select on public.promociones_vigentes to anon, authenticated;

-- Write the offer and its original copy together. Existing relations and other
-- language records are left in place when the promotion is edited.
create function public.guardar_promocion(p_id bigint, p_datos jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
  datos public.promociones;
  original public.promociones_traducciones;
  promocion bigint;
begin
  if not coalesce((select public.es_administrador_actual()), false) then
    raise exception using errcode = '42501', message = 'No tienes permiso para editar promociones.';
  end if;

  datos := jsonb_populate_record(null::public.promociones, p_datos);
  original := jsonb_populate_record(null::public.promociones_traducciones, p_datos);
  if datos.categoria is null or nullif(btrim(datos.imagen_principal), '') is null
    or nullif(btrim(original.titulo), '') is null then
    raise exception using errcode = '22023', message = 'Captura la categoría, la imagen y el título.';
  end if;

  if p_id is null then
    insert into public.promociones (
      categoria, imagen_principal, precio_promocional, precio_anterior, descuento_porcentaje, moneda,
      vigencia_desde, vigencia_hasta, viaje_desde, viaje_hasta, publicada
    ) values (
      datos.categoria, datos.imagen_principal, datos.precio_promocional, datos.precio_anterior, datos.descuento_porcentaje, datos.moneda,
      datos.vigencia_desde, datos.vigencia_hasta, datos.viaje_desde, datos.viaje_hasta, datos.publicada
    ) returning id into promocion;
  else
    update public.promociones set
      categoria = datos.categoria, imagen_principal = datos.imagen_principal,
      precio_promocional = datos.precio_promocional, precio_anterior = datos.precio_anterior,
      descuento_porcentaje = datos.descuento_porcentaje, moneda = datos.moneda,
      vigencia_desde = datos.vigencia_desde, vigencia_hasta = datos.vigencia_hasta,
      viaje_desde = datos.viaje_desde, viaje_hasta = datos.viaje_hasta, publicada = datos.publicada
    where id = p_id returning id into promocion;
    if not found then
      raise exception using errcode = 'P0002', message = 'No encontramos esta promoción.';
    end if;
  end if;

  insert into public.promociones_traducciones (promocion_id, idioma_id, titulo, etiqueta, condiciones)
  values (promocion, 1, btrim(original.titulo), coalesce(original.etiqueta, ''), coalesce(original.condiciones, ''))
  on conflict (promocion_id, idioma_id) do update
  set titulo = excluded.titulo, etiqueta = excluded.etiqueta, condiciones = excluded.condiciones;
  return promocion;
end;
$$;

revoke all on function public.guardar_promocion(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.guardar_promocion(bigint, jsonb) to authenticated;

insert into public.textos_configurables (seccion) values ('promociones');

alter policy textos_configurables_lectura on public.textos_configurables
  using (seccion in ('cotizacion', 'inicio', 'destino', 'hotel', 'promociones'));
alter policy textos_configurables_traducciones_lectura on public.textos_configurables_traducciones
  using (seccion in ('cotizacion', 'inicio', 'destino', 'hotel', 'promociones'));

create function public.publicar_textos_promociones(
  p_version integer, p_textos jsonb, p_traducciones jsonb
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  nueva_version integer;
  codigo text;
begin
  update public.textos_configurables
  set textos = p_textos, version = version + 1
  where seccion = 'promociones' and version = p_version
  returning version into nueva_version;

  if not found then
    raise exception using errcode = '40001', message = 'La configuración cambió mientras editabas.';
  end if;

  foreach codigo in array array['en', 'fr', 'de', 'pt'] loop
    insert into public.textos_configurables_traducciones (seccion, idioma, textos)
    values ('promociones', codigo, p_traducciones -> codigo)
    on conflict (seccion, idioma) do update set textos = excluded.textos;
  end loop;
  return nueva_version;
end;
$$;

revoke all on function public.publicar_textos_promociones(integer, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.publicar_textos_promociones(integer, jsonb, jsonb) to service_role;
notify pgrst, 'reload schema';
