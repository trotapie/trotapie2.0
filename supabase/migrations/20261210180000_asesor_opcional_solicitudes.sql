set local lock_timeout = '5s';

alter table public.solicitudes_cotizacion alter column empleado_id drop not null;

-- El validador existente vive en esquemas distintos según el entorno.
-- Conservar su función y sus reglas al asignar o cambiar un asesor.
do $$
declare
  validador text;
begin
  select format('%I.%I', n.nspname, p.proname) into strict validador
  from pg_trigger t
  join pg_proc p on p.oid = t.tgfoid
  join pg_namespace n on n.oid = p.pronamespace
  where t.tgrelid = 'public.solicitudes_cotizacion'::regclass
    and t.tgname = 'validar_asesor_cotizacion';

  execute format(
    'create or replace trigger validar_asesor_cotizacion
       before update of empleado_id on public.solicitudes_cotizacion
       for each row execute function %s()', validador);
  execute format(
    'create or replace trigger validar_asesor_cotizacion_al_insertar
       before insert on public.solicitudes_cotizacion
       for each row when (new.empleado_id is not null) execute function %s()', validador);
end;
$$;

notify pgrst, 'reload schema';
