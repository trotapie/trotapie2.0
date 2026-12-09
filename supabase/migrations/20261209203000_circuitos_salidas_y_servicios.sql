alter table public.circuitos
  add column salidas date[] not null default '{}',
  add column servicios text[] not null default '{}',
  add constraint circuitos_servicios_validos check (
    servicios <@ array['hospedaje', 'desayunos', 'transporte', 'guia_espanol']::text[]
  );
