alter table public.hoteles add column zona text;
grant select (zona) on public.hoteles to anon, authenticated;

alter table public.conceptos add column clave_insignia text unique;
grant select (clave_insignia) on public.conceptos to anon, authenticated;

-- Use one canonical concept per badge. Keep the original hotel concept independent.
with insignias(clave, nombre) as (
  values ('solo_adultos', 'Solo adultos'), ('proxima_apertura', 'Próxima apertura')
)
update public.conceptos c set clave_insignia = i.clave
from insignias i
where c.id = (
  select min(id) from public.conceptos where lower(btrim(descripcion)) = lower(i.nombre)
);

insert into public.conceptos (descripcion, clave_insignia)
values ('Solo adultos', 'solo_adultos'), ('Próxima apertura', 'proxima_apertura')
on conflict (clave_insignia) do nothing;

create table public.hotel_conceptos_publicos (
  hotel_id bigint not null references public.hoteles(id) on delete cascade,
  concepto_clave text not null references public.conceptos(clave_insignia),
  primary key (hotel_id, concepto_clave)
);
create index hotel_conceptos_publicos_concepto_idx on public.hotel_conceptos_publicos (concepto_clave);
alter table public.hotel_conceptos_publicos enable row level security;
grant select on public.hotel_conceptos_publicos to anon, authenticated;
create policy hotel_conceptos_activos on public.hotel_conceptos_publicos
  for select to anon, authenticated using (
    exists (select 1 from public.hoteles h where h.id = hotel_id and h.activo)
  );
create policy hotel_conceptos_admin on public.hotel_conceptos_publicos
  for select to authenticated using ((select public.es_administrador_actual()));

insert into public.hotel_conceptos_publicos (hotel_id, concepto_clave)
select h.id, 'solo_adultos' from public.hoteles h
join public.conceptos c on c.id = h.concepto_id
where lower(btrim(c.descripcion)) = 'solo adultos';

with ejemplos(id, nombre, zona, solo_adultos) as (
  values
    (3, 'Breathless Riviera Cancún Resort & Spa', 'Puerto Morelos', true),
    (7, 'Hotel Riu Vallarta', 'Nuevo Vallarta', false),
    (8, 'Hotel Riu Palace Pacifico', 'Nuevo Vallarta', false),
    (14, 'Dreams Estrella del Mar Golf & Spa Resort', 'Estrella del Mar', false),
    (15, 'Riu Emerald Bay', 'Nuevo Mazatlán', false),
    (25, 'Hotel Royal Villas Resort', 'Zona Dorada', false),
    (63, 'Hotel Marina El Cid Spa & Beach Resort', 'Puerto Morelos', false),
    (67, 'Moon Palace Cancún', 'Sur de Cancún', false),
    (68, 'Moon Palace Nizuc - Cancún', 'Punta Nizuc', false),
    (74, 'La Casa de la Playa Xcaret', 'Xcaret', true),
    (78, 'Gr Solaris Cancún', 'Zona Hotelera', false),
    (107, 'PACIFICA Golf & Spa Resort Pueblo Bonito', 'Lado Pacífico', false),
    (109, 'Pueblo Bonito Rosé Resort & Spa', 'Playa El Médano', false),
    (112, 'AVA Resort Cancún', 'Sur de la Zona Hotelera', false),
    (123, 'Garza Blanca Resort & Spa Los Cabos', 'Corredor', false),
    (140, 'Hotel Emporio Ixtapa', 'Ixtapa', false),
    (141, 'Excellence Playa Mujeres', 'Costa Mujeres', false),
    (158, 'Krystal Beach Acapulco', 'Costera', false),
    (165, 'The Reef 28 Adults Only All Suites & Spa', 'Centro', true),
    (175, 'Fairmont Heritage Place Acapulco', 'Diamante', false),
    (178, 'Allegro Cozumel - Todo incluido', 'Costera Sur', false),
    (180, 'Barceló Ixtapa - Todo incluido', 'Ixtapa', false),
    (182, 'Barceló Maya Beach - Todo incluido', 'Xpu-Ha', false),
    (188, 'Occidental Costa Cancún - Todo incluido', 'Zona Hotelera', false),
    (190, 'Occidental Cozumel - Todo incluido', 'Costera Sur', false),
    (193, 'Royal Hideaway Playacar - Solo adultos - Todo incluido', null, true),
    (199, 'Margaritaville Island Reserve Riviera Maya - Solo adultos', 'Puerto Morelos', true),
    (201, 'Conrad Punta de Mita', 'Punta de Mita', false),
    (205, 'Fiesta Americana Cozumel - Todo incluido', 'Costera Sur', false),
    (207, 'Hilton Grand Vacations Club Zihuatanejo', 'Zihuatanejo', false),
    (208, 'Excellence El Carmen', 'Uvero Alto', true),
    (209, 'Excellence Punta Cana', 'Uvero Alto', true),
    (210, 'Excellence Oyster Bay', 'Falmouth', true),
    (223, 'Dos Patios Querétaro Curamoria Collection', 'Centro Histórico', false),
    (225, 'Fiesta Americana Hacienda Galindo Resort & Spa', 'San Juan del Río', false),
    (231, 'Fiesta Inn Morelia Altozano', 'Altozano', false)
), coincidencias as (
  select e.* from ejemplos e
  join public.hotel_traducciones t on t.hotel_id = e.id and t.idioma_id = 1 and t.nombre_hotel = e.nombre
), zonas as (
  update public.hoteles h set zona = e.zona
  from coincidencias e where h.id = e.id and e.zona is not null
)
insert into public.hotel_conceptos_publicos (hotel_id, concepto_clave)
select e.id, 'solo_adultos' from coincidencias e
where e.solo_adultos
on conflict do nothing;

alter function public.guardar_hotel_estancia_admin(bigint, jsonb)
  rename to guardar_hotel_estancia_con_amenidades_admin;
revoke all on function public.guardar_hotel_estancia_con_amenidades_admin(bigint, jsonb)
  from public, anon, authenticated;

create function public.guardar_hotel_estancia_admin(p_hotel_id bigint, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  resultado jsonb;
  hotel bigint;
  clave text;
begin
  resultado := public.guardar_hotel_estancia_con_amenidades_admin(p_hotel_id, p_payload);
  hotel := (resultado->>'hotel_id')::bigint;
  if p_payload ? 'zona' then
    update public.hoteles set zona = nullif(btrim(p_payload->>'zona'), '') where id = hotel;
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

revoke all on function public.guardar_hotel_estancia_admin(bigint, jsonb) from public, anon;
grant execute on function public.guardar_hotel_estancia_admin(bigint, jsonb) to authenticated;

create function public.zonas_hoteles_publicos(p_destino_id bigint)
returns table(zona text)
language sql stable
security invoker
set search_path = ''
as $$
  select distinct h.zona
  from public.hoteles h
  where h.catalogo_destino_id = p_destino_id and h.activo and h.zona is not null
  order by h.zona;
$$;

revoke all on function public.zonas_hoteles_publicos(bigint) from public;
grant execute on function public.zonas_hoteles_publicos(bigint) to anon, authenticated;
