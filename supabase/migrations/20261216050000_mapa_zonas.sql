-- Un solo contorno por zona, sin repetir el primer vértice: [[lat, lng], ...].
create function public.contorno_zona_valido(p jsonb) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare
  punto jsonb;
  anterior jsonb;
  doble_area numeric := 0;
  lados lseg[] := '{}';
  n int;
begin
  if jsonb_typeof(p) <> 'array' then return false; end if;
  n := jsonb_array_length(p);
  anterior := p -> -1;
  if n not between 3 and 500 then return false; end if;
  if (select count(distinct value) from jsonb_array_elements(p)) <> n then return false; end if;
  for punto in select value from jsonb_array_elements(p) loop
    if jsonb_typeof(punto) <> 'array' then return false; end if;
    if jsonb_array_length(punto) <> 2 or jsonb_typeof(punto->0) <> 'number'
      or jsonb_typeof(punto->1) <> 'number'
      or abs((punto->>0)::numeric) > 90 or abs((punto->>1)::numeric) > 180
    then return false; end if;
    doble_area := doble_area + (anterior->>0)::numeric * (punto->>1)::numeric
      - (anterior->>1)::numeric * (punto->>0)::numeric;
    lados := array_append(lados, lseg(point((anterior->>0)::float8,(anterior->>1)::float8),
      point((punto->>0)::float8,(punto->>1)::float8)));
    anterior := punto;
  end loop;
  for i in 1..n loop
    for j in i+2..n loop
      if not (i = 1 and j = n) and lados[i] ?# lados[j] then return false; end if;
    end loop;
  end loop;
  return doble_area <> 0;
end;
$$;

alter table public.catalogo_zonas
  add column color text not null default '#00866b' check (color ~ '^#[0-9a-fA-F]{6}$'),
  add column contorno jsonb check (public.contorno_zona_valido(contorno));

update public.catalogo_zonas set color =
  (array['#00866b','#3366cc','#c56012','#864eb6','#be375c','#147f98'])[1 + (id % 6)::int];

create function public.mapa_zonas_admin(p_destino_id bigint)
returns table(id bigint, nombre text, activa boolean, hoteles bigint, color text, contorno jsonb)
language sql stable security definer set search_path = '' as $$
  select s.*, z.color, z.contorno
  from public.zonas_destino_admin(p_destino_id) s join public.catalogo_zonas z on z.id = s.id
  order by s.nombre;
$$;

-- Reutiliza permisos, bloqueos y cambios manuales de hoteles en la misma transacción.
create function public.guardar_mapa_zona_admin(
  p_destino_id bigint, p_zona_id bigint, p_nombre text, p_activa boolean, p_cambios jsonb,
  p_color text, p_contorno jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  zona jsonb;
begin
  zona := public.guardar_zona_hoteles_admin(p_destino_id,p_zona_id,p_nombre,p_activa,p_cambios);
  update public.catalogo_zonas z set color = p_color, contorno = p_contorno
    where z.id = (zona->>'id')::bigint and z.catalogo_destino_id = p_destino_id
    returning to_jsonb(z) into strict zona;
  return zona;
end;
$$;

revoke all on function public.mapa_zonas_admin(bigint),
  public.guardar_mapa_zona_admin(bigint,bigint,text,boolean,jsonb,text,jsonb) from public, anon;
grant execute on function public.mapa_zonas_admin(bigint),
  public.guardar_mapa_zona_admin(bigint,bigint,text,boolean,jsonb,text,jsonb) to authenticated;

create or replace function public.hoteles_para_zona_admin(p_destino_id bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public.es_administrador_actual() or public.has_permission('destinos.edit'), false) then
    raise insufficient_privilege using message = 'No tienes permiso para editar destinos.';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(hotel) order by hotel.nombre, hotel.id), '[]'::jsonb)
    from (
      select h.id, h.activo, h.ubicacion, coalesce(nullif(btrim(t.nombre_hotel), ''), 'Hotel #' || h.id) as nombre,
        array(select hz.zona_id from public.hotel_zonas hz where hz.hotel_id = h.id order by hz.zona_id) as zona_ids
      from public.hoteles h
      left join public.hotel_traducciones t on t.hotel_id = h.id and t.idioma_id = 1
      where h.catalogo_destino_id = p_destino_id
    ) hotel
  );
end;
$$;
