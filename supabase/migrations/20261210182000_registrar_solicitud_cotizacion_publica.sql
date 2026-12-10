set local lock_timeout = '5s';

alter table public.clientes add column if not exists telefono_solicitud numeric;

create or replace function public.registrar_solicitud_cotizacion_publica(p_datos jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  nombre text := nullif(trim(p_datos->>'nombre'), '');
  telefono_ingresado text := p_datos->>'telefono';
  correo text := nullif(trim(p_datos->>'correo'), '');
  entrada date := (p_datos->>'fecha_entrada')::date;
  salida date := (p_datos->>'fecha_salida')::date;
  idioma text := p_datos->>'idioma';
  hotel bigint := (p_datos->>'hotel_id')::bigint;
  asesor bigint := (p_datos->>'empleado_id')::bigint;
  regimen bigint := (p_datos->>'regimen_id')::bigint;
  principal bigint;
  habitaciones jsonb := p_datos->'habitaciones';
  cliente bigint;
  solicitud bigint;
begin
  if nombre is null or char_length(nombre) > 255
     or telefono_ingresado is null or telefono_ingresado !~ '^[0-9]{10}$'
     or entrada is null or salida is null or entrada >= salida
     or idioma is null or idioma not in ('es', 'en', 'fr', 'de', 'pt')
     or jsonb_typeof(habitaciones->'distribucion') is distinct from 'array' then
    raise exception 'Revisa el nombre, WhatsApp, las fechas y las habitaciones.' using errcode = '22023';
  end if;
  if jsonb_array_length(habitaciones->'distribucion') = 0 then
    raise exception 'Indica al menos una habitación.' using errcode = '22023';
  end if;

  select h.regimen_id into principal from public.hoteles h where h.id = hotel and h.activo;
  if not found then
    raise exception 'El hotel seleccionado ya no está disponible.' using errcode = '22023';
  end if;
  if (regimen is null and (principal is not null or exists (
        select 1 from public.regimen_hotel rh where rh.hotel_id = hotel
      ))) or (regimen is not null and regimen is distinct from principal and not exists (
        select 1 from public.regimen_hotel rh where rh.hotel_id = hotel and rh.regimen_id = regimen
      )) then
    raise exception 'Selecciona un régimen de alojamiento válido para el hotel.' using errcode = '22023';
  end if;

  insert into public.clientes (nombre, nombre_completo, email, telefono, recibir_ofertas)
  values (nombre, nombre, correo, telefono_ingresado::numeric, false)
  on conflict (telefono) do nothing returning id into cliente;

  -- Un número conocido no autentica al visitante ni le permite editar al cliente existente.
  if cliente is null then
    insert into public.clientes (nombre, nombre_completo, email, telefono_solicitud, recibir_ofertas)
    values (nombre, nombre, correo, telefono_ingresado::numeric, false) returning id into cliente;
  end if;

  insert into public.solicitudes_cotizacion (
    cliente_id, hotel_id, empleado_id, regimen_id, idioma, fecha_entrada, fecha_salida, noches,
    habitaciones, peticiones_especiales, recibir_ofertas
  ) values (
    cliente, hotel, asesor, regimen, idioma, entrada, salida, salida - entrada,
    habitaciones, nullif(trim(p_datos->>'peticiones_especiales'), ''), false
  ) returning id into solicitud;
  return solicitud;
end;
$$;

revoke all on function public.registrar_solicitud_cotizacion_publica(jsonb) from public;
grant execute on function public.registrar_solicitud_cotizacion_publica(jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
