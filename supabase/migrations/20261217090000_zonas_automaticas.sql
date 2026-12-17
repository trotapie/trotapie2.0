-- Las asociaciones anteriores son decisiones manuales, incluso fuera del contorno.
alter table public.hoteles add column latitud float8, add column longitud float8,
  add constraint coordenadas_hotel check (
    (latitud is null) = (longitud is null) and latitud between -90 and 90 and longitud between -180 and 180);
grant select(latitud,longitud) on public.hoteles to authenticated;
alter table public.hotel_zonas add column automatica boolean not null default false;
create table public.hotel_zonas_excluidas (
  hotel_id bigint not null, zona_id bigint not null, catalogo_destino_id bigint not null,
  primary key(hotel_id,zona_id),
  foreign key(hotel_id,catalogo_destino_id) references public.hoteles(id,catalogo_destino_id)
    on update restrict on delete cascade,
  foreign key(zona_id,catalogo_destino_id) references public.catalogo_zonas(id,catalogo_destino_id) on delete cascade
);
alter table public.hotel_zonas_excluidas enable row level security;
revoke all on public.hotel_zonas_excluidas from public, anon, authenticated;
grant select on public.hotel_zonas_excluidas to authenticated;
create policy ver_excepciones on public.hotel_zonas_excluidas for select to authenticated using
  ((select public.es_administrador_actual() or public.has_permission('hoteles.edit') or public.has_permission('destinos.edit')));

create or replace function public.limpiar_zonas_al_cambiar_destino() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.hotel_zonas_excluidas where hotel_id = old.id;
  delete from public.hotel_zonas where hotel_id = old.id;
  return new;
end;
$$;

-- Ray casting en [lat,lng]; el borde también pertenece a la zona.
create function public.zona_contiene(p jsonb, x float8, y float8) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare
  a float8 := (p->-1->>0)::float8; b float8 := (p->-1->>1)::float8;
  c float8; d float8; v jsonb; dentro boolean := false;
begin
  for v in select value from jsonb_array_elements(p) loop
    c := (v->>0)::float8; d := (v->>1)::float8;
    if x between least(a,c) and greatest(a,c) and y between least(b,d) and greatest(b,d)
      and abs((c-a)*(y-b)-(d-b)*(x-a)) <= 1e-14 then return true; end if;
    if (a>x) <> (c>x) then
      if y < b+(d-b)*(x-a)/(c-a) then dentro := not dentro; end if;
    end if;
    a := c; b := d;
  end loop;
  return dentro;
end;
$$;

-- Solo marcadores explícitos. @, center y ll pueden indicar la cámara.
create function public.punto_hotel(u text) returns float8[]
language plpgsql immutable strict set search_path = '' as $$
declare
  s text := replace(replace(btrim(u),'%2C',','),'%2c',',');
  m text[]; x float8; y float8;
begin
  m := regexp_match(s,'!3d(-?[0-9.]+)!4d(-?[0-9.]+)');
  if m is null then
    m := regexp_match(s,'!2d(-?[0-9.]+)!3d(-?[0-9.]+)');
    if m is not null then m := array[m[2],m[1]]; end if;
  end if;
  m := coalesce(m,regexp_match(s,'(?:^|[?&](?:q|query)=)(-?[0-9.]+),\s*(-?[0-9.]+)(?:$|[&#])'));
  x := m[1]::float8; y := m[2]::float8;
  if abs(x)<=90 and abs(y)<=180 then return array[x,y]; end if;
  return null;
exception when invalid_text_representation or numeric_value_out_of_range then return null;
end;
$$;

alter function public.guardar_hotel_estancia_admin(bigint,jsonb) rename to guardar_hotel_sin_geografia;
revoke all on function public.guardar_hotel_sin_geografia(bigint,jsonb) from public, anon, authenticated;
create function public.guardar_hotel_estancia_admin(p_hotel_id bigint,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r jsonb; h bigint; dest bigint; x float8; y float8; cambio record;
begin
  -- El guardado existente valida permisos, destino y cambios manuales.
  r := public.guardar_hotel_sin_geografia(p_hotel_id,p_payload);
  h := (r->>'hotel_id')::bigint;
  select catalogo_destino_id into dest from public.hoteles where id=h;
  x := (p_payload->>'latitud')::float8;
  y := (p_payload->>'longitud')::float8;
  if not (p_payload ? 'latitud') then
    x := (public.punto_hotel(p_payload->>'ubicacion'))[1];
    y := (public.punto_hotel(p_payload->>'ubicacion'))[2];
  end if;
  update public.hoteles set latitud=x,longitud=y where id=h;
  for cambio in select * from jsonb_to_recordset(coalesce(p_payload->'cambios_zonas','[]'))
    as c(id bigint, asociar boolean, restaurar boolean) loop
    if cambio.asociar or cambio.restaurar then
      delete from public.hotel_zonas_excluidas where hotel_id=h and zona_id=cambio.id;
      update public.hotel_zonas set automatica=false where hotel_id=h and zona_id=cambio.id;
    else
      insert into public.hotel_zonas_excluidas
        select h,id,dest from public.catalogo_zonas where id=cambio.id and catalogo_destino_id=dest
        on conflict do nothing;
    end if;
  end loop;
  delete from public.hotel_zonas where hotel_id=h and automatica;
  insert into public.hotel_zonas(hotel_id,zona_id,catalogo_destino_id,automatica)
    select h,z.id,dest,true from public.catalogo_zonas z
    where z.catalogo_destino_id=dest and z.activa and public.zona_contiene(z.contorno,x,y)
      and not exists(select 1 from public.hotel_zonas_excluidas e where e.hotel_id=h and e.zona_id=z.id)
    on conflict do nothing;
  return r;
end;
$$;
revoke all on function public.guardar_hotel_estancia_admin(bigint,jsonb) from public,anon;
grant execute on function public.guardar_hotel_estancia_admin(bigint,jsonb) to authenticated;

create or replace function public.hoteles_para_zona_admin(p_destino_id bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public.es_administrador_actual() or public.has_permission('destinos.edit'),false) then
    raise insufficient_privilege using message='No tienes permiso para editar destinos.';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(s) order by s.nombre,s.id),'[]') from (
    select h.id,h.activo,h.ubicacion,h.latitud,h.longitud,
      coalesce(nullif(btrim(t.nombre_hotel),''),'Hotel #'||h.id) nombre,
      array(select zona_id from public.hotel_zonas where hotel_id=h.id order by zona_id) zona_ids,
      array(select zona_id from public.hotel_zonas where hotel_id=h.id and automatica) automaticas
    from public.hoteles h left join public.hotel_traducciones t on t.hotel_id=h.id and t.idioma_id=1
    where h.catalogo_destino_id=p_destino_id
  ) s);
end;
$$;

-- p_zona nula: recalcular el destino. Sin firma la operación es únicamente de lectura.
create function public.revisar_zonas_admin(p_destino_id bigint,p_zona jsonb,p_firma text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  zid bigint := (p_zona->>'id')::bigint;
  cambios jsonb := coalesce(p_zona->'cambios','[]');
  resultado jsonb; zona jsonb; firma text; cambio record;
begin
  if not coalesce(public.es_administrador_actual() or public.has_permission('destinos.edit'),false) then
    raise insufficient_privilege using message='No tienes permiso para editar destinos.';
  end if;
  if p_firma is not null then
    perform 1 from public.hoteles where catalogo_destino_id=p_destino_id order by id for update;
    perform 1 from public.catalogo_zonas where catalogo_destino_id=p_destino_id order by id for update;
  end if;
  if zid is not null and not exists(select 1 from public.catalogo_zonas where id=zid and catalogo_destino_id=p_destino_id)
    then raise exception 'La zona ya no está disponible.'; end if;
  if nullif(p_zona->'contorno','null') is not null and not public.contorno_zona_valido(p_zona->'contorno')
    then raise exception 'Revisa el contorno de la zona.'; end if;

  with hoteles as materialized (
    select h.id,coalesce(nullif(btrim(t.nombre_hotel),''),'Hotel #'||h.id) nombre,
      case when h.latitud is not null then array[h.latitud,h.longitud] else public.punto_hotel(h.ubicacion) end punto,
      h.latitud is null recuperar
    from public.hoteles h left join public.hotel_traducciones t on t.hotel_id=h.id and t.idioma_id=1
    where h.catalogo_destino_id=p_destino_id
  ), zonas as (
    select id,nombre,activa,contorno from public.catalogo_zonas where catalogo_destino_id=p_destino_id and p_zona is null
    union all select zid,p_zona->>'nombre',(p_zona->>'activa')::boolean,nullif(p_zona->'contorno','null') where p_zona is not null
  ), plan as (
    select h.id,h.nombre,z.id zona_id,z.nombre zona,hz.hotel_id is not null anterior,
      coalesce(c.asociar,case when hz.automatica=false then true
        else e.hotel_id is null and z.activa and public.zona_contiene(z.contorno,h.punto[1],h.punto[2]) end,false) asociar
    from hoteles h cross join zonas z
    left join public.hotel_zonas hz on hz.hotel_id=h.id and hz.zona_id=z.id
    left join public.hotel_zonas_excluidas e on e.hotel_id=h.id and e.zona_id=z.id
    left join jsonb_to_recordset(cambios) c(id bigint,asociar boolean) on c.id=h.id
  )
  select jsonb_build_object(
    'cambios',coalesce(jsonb_agg(to_jsonb(plan) order by nombre,id,zona_id) filter(where anterior<>asociar),'[]'),
    'conservadas',count(*) filter(where anterior and asociar),
    'pendientes',(select coalesce(jsonb_agg(nombre order by nombre,id),'[]') from hoteles where punto is null),
    'recuperados',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'nombre',nombre,'punto',punto) order by id),'[]')
      from hoteles where recuperar and punto is not null)
  ) into resultado from plan;
  firma := md5(jsonb_build_array(p_destino_id,p_zona,resultado)::text);
  if p_firma is null then return resultado || jsonb_build_object('firma',firma); end if;
  if p_firma<>firma then raise exception 'Los datos cambiaron. Cancela y vuelve a revisar la vista previa.'; end if;

  if p_zona is not null then
    zona := public.guardar_mapa_zona_admin(p_destino_id,zid,p_zona->>'nombre',(p_zona->>'activa')::boolean,
      cambios,p_zona->>'color',nullif(p_zona->'contorno','null'));
    zid := (zona->>'id')::bigint;
    for cambio in select * from jsonb_to_recordset(cambios) c(id bigint,asociar boolean) loop
      if cambio.asociar then
        delete from public.hotel_zonas_excluidas where hotel_id=cambio.id and zona_id=zid;
        update public.hotel_zonas set automatica=false where hotel_id=cambio.id and zona_id=zid;
      else
        insert into public.hotel_zonas_excluidas values(cambio.id,zid,p_destino_id) on conflict do nothing;
      end if;
    end loop;
  end if;
  update public.hoteles h set latitud=(r.punto->>0)::float8,longitud=(r.punto->>1)::float8
    from jsonb_to_recordset(resultado->'recuperados') r(id bigint,punto jsonb)
    where h.id=r.id and h.catalogo_destino_id=p_destino_id;
  delete from public.hotel_zonas hz using jsonb_to_recordset(resultado->'cambios') c(id bigint,zona_id bigint,asociar boolean)
    where not c.asociar and hz.hotel_id=c.id and hz.zona_id=c.zona_id and hz.automatica;
  insert into public.hotel_zonas(hotel_id,zona_id,catalogo_destino_id,automatica)
    select c.id,coalesce(c.zona_id,zid),p_destino_id,true
    from jsonb_to_recordset(resultado->'cambios') c(id bigint,zona_id bigint,asociar boolean)
    where c.asociar on conflict do nothing;
  return coalesce(zona,'{}');
end;
$$;
revoke all on function public.revisar_zonas_admin(bigint,jsonb,text) from public,anon;
grant execute on function public.revisar_zonas_admin(bigint,jsonb,text) to authenticated;
revoke execute on function public.guardar_mapa_zona_admin(bigint,bigint,text,boolean,jsonb,text,jsonb) from authenticated;
