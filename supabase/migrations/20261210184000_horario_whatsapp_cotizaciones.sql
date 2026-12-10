set local lock_timeout = '5s';

alter table public.configuracion_cotizaciones
  add column if not exists horario_whatsapp text
    check (horario_whatsapp is null or char_length(horario_whatsapp) between 1 and 300);

-- Se conserva la política de actualización exclusiva para administradores.
grant update (horario_whatsapp) on public.configuracion_cotizaciones to authenticated;

notify pgrst, 'reload schema';
