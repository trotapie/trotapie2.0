alter table public.catalogo_zonas add unique (id, catalogo_destino_id);
alter table public.hoteles add unique (id, catalogo_destino_id);

create table public.hotel_zonas (
  hotel_id bigint not null,
  zona_id bigint not null,
  catalogo_destino_id bigint not null,
  primary key (hotel_id, zona_id),
  foreign key (hotel_id, catalogo_destino_id)
    references public.hoteles(id, catalogo_destino_id) on delete cascade,
  foreign key (zona_id, catalogo_destino_id)
    references public.catalogo_zonas(id, catalogo_destino_id) on delete cascade
);
create index hotel_zonas_por_zona on public.hotel_zonas(zona_id, catalogo_destino_id);

insert into public.hotel_zonas (hotel_id, zona_id, catalogo_destino_id)
select h.id, h.zona_id, h.catalogo_destino_id
from public.hoteles h join public.catalogo_zonas z
  on z.id = h.zona_id and z.catalogo_destino_id = h.catalogo_destino_id;

alter table public.hotel_zonas enable row level security;
revoke all on public.hotel_zonas from public, anon, authenticated;
grant select on public.hotel_zonas to anon, authenticated;
grant select (id, nombre, activa, catalogo_destino_id) on public.catalogo_zonas to anon;
create policy zonas_publicas on public.catalogo_zonas for select to anon, authenticated using (activa);
create policy hotel_zonas_publicas on public.hotel_zonas for select to anon, authenticated using (
  exists (select 1 from public.hoteles h where h.id = hotel_id and h.activo)
  and exists (select 1 from public.catalogo_zonas z where z.id = zona_id and z.activa)
);
create policy hotel_zonas_edicion on public.hotel_zonas for select to authenticated using (
  (select public.es_administrador_actual() or public.has_permission('hoteles.edit') or public.has_permission('destinos.edit'))
);

create or replace function public.zonas_hoteles_publicos(p_destino_id bigint)
returns table(zona text) language sql stable security invoker set search_path = '' as $$
  select distinct z.nombre
  from public.hotel_zonas hz
  join public.catalogo_zonas z on z.id = hz.zona_id
  join public.hoteles h on h.id = hz.hotel_id
  where hz.catalogo_destino_id = p_destino_id and h.activo and z.activa
  order by z.nombre;
$$;

create or replace function public.zonas_destino_admin(p_destino_id bigint)
returns table(id bigint, nombre text, activa boolean, hoteles bigint)
language sql stable security definer set search_path = '' as $$
  select z.id, z.nombre, z.activa, count(hz.hotel_id)
  from public.catalogo_zonas z left join public.hotel_zonas hz on hz.zona_id = z.id
  where z.catalogo_destino_id = p_destino_id
    and (select public.es_administrador_actual() or public.has_permission('destinos.edit'))
  group by z.id order by z.nombre;
$$;

create or replace function public.hoteles_para_zona_admin(p_destino_id bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public.es_administrador_actual() or public.has_permission('destinos.edit'), false) then
    raise insufficient_privilege using message = 'No tienes permiso para editar destinos.';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(hotel) order by hotel.nombre, hotel.id), '[]'::jsonb)
    from (
      select h.id, h.activo, coalesce(nullif(btrim(t.nombre_hotel), ''), 'Hotel #' || h.id) as nombre,
        array(select hz.zona_id from public.hotel_zonas hz where hz.hotel_id = h.id order by hz.zona_id) as zona_ids
      from public.hoteles h
      left join public.hotel_traducciones t on t.hotel_id = h.id and t.idioma_id = 1
      where h.catalogo_destino_id = p_destino_id
    ) hotel
  );
end;
$$;

create or replace function public.guardar_zona_hoteles_admin(
  p_destino_id bigint, p_zona_id bigint, p_nombre text, p_activa boolean, p_cambios jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  zona public.catalogo_zonas%rowtype;
  cambio record;
begin
  if not coalesce(public.es_administrador_actual() or public.has_permission('destinos.edit'), false) then
    raise insufficient_privilege using message = 'No tienes permiso para editar destinos.';
  end if;
  -- Lock hotels first, matching the order used by the hotel editor.
  perform 1 from public.hoteles h
    where h.catalogo_destino_id = p_destino_id
      and h.id in (select c.id from jsonb_to_recordset(p_cambios) as c(id bigint))
    order by h.id for update;

  if p_zona_id is null then
    insert into public.catalogo_zonas(catalogo_destino_id, nombre, activa)
      values(p_destino_id, p_nombre, p_activa) returning * into zona;
  else
    update public.catalogo_zonas set nombre = p_nombre, activa = p_activa
      where id = p_zona_id and catalogo_destino_id = p_destino_id returning * into zona;
    if not found then raise exception 'La zona ya no está disponible en este destino.'; end if;
  end if;

  for cambio in select * from jsonb_to_recordset(p_cambios) as c(id bigint, asociar boolean) loop
    if cambio.asociar then
      if not zona.activa then raise exception 'Activa la zona para asociar nuevos hoteles.'; end if;
      if not exists (select 1 from public.hoteles h where h.id = cambio.id and h.catalogo_destino_id = p_destino_id) then
        raise exception 'Uno de los hoteles ya no pertenece a este destino.';
      end if;
      insert into public.hotel_zonas (hotel_id, zona_id, catalogo_destino_id)
        values (cambio.id, zona.id, p_destino_id) on conflict do nothing;
    else
      delete from public.hotel_zonas where hotel_id = cambio.id and zona_id = zona.id;
    end if;
  end loop;
  return to_jsonb(zona);
end;
$$;

drop trigger actualizar_zona_hoteles on public.catalogo_zonas;
drop trigger proyectar_zona_hotel on public.hoteles;
drop function public.actualizar_zona_hoteles();
drop function public.proyectar_zona_hotel();

create function public.limpiar_zonas_al_cambiar_destino() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.hotel_zonas where hotel_id = old.id;
  return new;
end;
$$;
revoke all on function public.limpiar_zonas_al_cambiar_destino() from public, anon, authenticated;
create trigger limpiar_zonas_al_cambiar_destino before update of catalogo_destino_id on public.hoteles
  for each row when (old.catalogo_destino_id is distinct from new.catalogo_destino_id)
  execute function public.limpiar_zonas_al_cambiar_destino();

create or replace function public.guardar_hotel_estancia_admin(p_hotel_id bigint, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  resultado jsonb;
  hotel bigint;
  clave text;
  cambio record;
  destino bigint;
begin
  resultado := public.guardar_hotel_estancia_con_amenidades_admin(p_hotel_id, p_payload);
  hotel := (resultado->>'hotel_id')::bigint;
  select catalogo_destino_id into destino from public.hoteles where id = hotel;
  for cambio in
    select * from jsonb_to_recordset(coalesce(p_payload->'cambios_zonas', '[]'::jsonb)) as c(id bigint, asociar boolean)
  loop
    if cambio.asociar then
      perform 1 from public.catalogo_zonas where id = cambio.id and catalogo_destino_id = destino and activa for share;
      if not found then raise exception 'Selecciona zonas activas del destino.'; end if;
      insert into public.hotel_zonas (hotel_id, zona_id, catalogo_destino_id)
        values (hotel, cambio.id, destino) on conflict do nothing;
    else
      delete from public.hotel_zonas where hotel_id = hotel and zona_id = cambio.id;
    end if;
  end loop;
  foreach clave in array array['solo_adultos', 'proxima_apertura'] loop
    if p_payload ? clave then
      if (p_payload->>clave)::boolean then
        insert into public.hotel_conceptos_publicos values (hotel, clave) on conflict do nothing;
      else
        delete from public.hotel_conceptos_publicos where hotel_id = hotel and concepto_clave = clave;
      end if;
    end if;
  end loop;
  return resultado;
end;
$$;

alter table public.hoteles drop column zona_id, drop column zona;
