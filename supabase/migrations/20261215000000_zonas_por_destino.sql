create table public.catalogo_zonas (
  id bigint generated always as identity primary key,
  catalogo_destino_id bigint not null references public.catalogo_destinos(id) on delete cascade,
  nombre text not null check (nombre = btrim(nombre) and nombre <> ''),
  activa boolean not null default true
);
create unique index zonas_nombre_destino on public.catalogo_zonas
  (catalogo_destino_id, lower(regexp_replace(nombre, '\s+', ' ', 'g')));

alter table public.catalogo_zonas enable row level security;
revoke all on public.catalogo_zonas from public, anon, authenticated;
grant select, delete, insert (catalogo_destino_id, nombre, activa), update (nombre, activa)
  on public.catalogo_zonas to authenticated;
create policy zonas_edicion on public.catalogo_zonas for all to authenticated
  using ((select public.es_administrador_actual() or public.has_permission('destinos.edit')))
  with check ((select public.es_administrador_actual() or public.has_permission('destinos.edit')));
create policy zonas_hoteles on public.catalogo_zonas for select to authenticated
  using ((select public.has_permission('hoteles.edit')));

alter table public.hoteles add column zona_id bigint references public.catalogo_zonas(id) on delete restrict;
grant select (zona_id) on public.hoteles to authenticated;
create index hoteles_zona_id on public.hoteles(zona_id);

insert into public.catalogo_zonas (catalogo_destino_id, nombre)
select catalogo_destino_id, min(nombre)
from (
  select catalogo_destino_id, btrim(regexp_replace(zona, '\s+', ' ', 'g')) nombre
  from public.hoteles where catalogo_destino_id is not null
) h where nombre <> ''
group by catalogo_destino_id, lower(nombre);

update public.hoteles h set zona_id = z.id, zona = z.nombre
from public.catalogo_zonas z where h.catalogo_destino_id = z.catalogo_destino_id
  and lower(btrim(regexp_replace(h.zona, '\s+', ' ', 'g'))) = lower(z.nombre);

-- Keep the existing public API (cards, detail and filter) as a read-only projection.
create function public.proyectar_zona_hotel() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  z public.catalogo_zonas%rowtype;
begin
  if tg_op = 'UPDATE' and new.catalogo_destino_id is distinct from old.catalogo_destino_id
     and new.zona_id is not distinct from old.zona_id then
    new.zona_id := null;
  end if;
  new.zona := null;
  if new.zona_id is not null then
    select * into z from public.catalogo_zonas where id = new.zona_id
      and catalogo_destino_id = new.catalogo_destino_id for share;
    if not found or (not z.activa and (tg_op = 'INSERT' or old.zona_id is distinct from new.zona_id)) then
      raise exception 'Selecciona una zona activa del destino.';
    end if;
    if z.activa then new.zona := z.nombre; end if;
  end if;
  return new;
end;
$$;
revoke all on function public.proyectar_zona_hotel() from public, anon, authenticated;
create trigger proyectar_zona_hotel before insert or update of zona_id, catalogo_destino_id, zona
  on public.hoteles for each row execute function public.proyectar_zona_hotel();

create function public.actualizar_zona_hoteles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.hoteles set zona = case when new.activa then new.nombre end where zona_id = new.id;
  return new;
end;
$$;
revoke all on function public.actualizar_zona_hoteles() from public, anon, authenticated;
create trigger actualizar_zona_hoteles after update of nombre, activa on public.catalogo_zonas
  for each row execute function public.actualizar_zona_hoteles();

create or replace function public.guardar_hotel_estancia_admin(p_hotel_id bigint, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  resultado jsonb;
  hotel bigint;
  clave text;
begin
  resultado := public.guardar_hotel_estancia_con_amenidades_admin(p_hotel_id, p_payload);
  hotel := (resultado->>'hotel_id')::bigint;
  if p_payload ? 'zona_id' then
    update public.hoteles set zona_id = (p_payload->>'zona_id')::bigint where id = hotel;
  end if;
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

-- Count inactive hotels too, even when the destination editor cannot browse hotels.
create function public.zonas_destino_admin(p_destino_id bigint)
returns table(id bigint, nombre text, activa boolean, hoteles bigint)
language sql stable security definer set search_path = '' as $$
  select z.id, z.nombre, z.activa, count(h.id)
  from public.catalogo_zonas z left join public.hoteles h on h.zona_id = z.id
  where z.catalogo_destino_id = p_destino_id
    and (select public.es_administrador_actual() or public.has_permission('destinos.edit'))
  group by z.id order by z.nombre;
$$;
revoke all on function public.zonas_destino_admin(bigint) from public, anon;
grant execute on function public.zonas_destino_admin(bigint) to authenticated;
