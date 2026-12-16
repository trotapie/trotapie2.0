-- Removing a zone clears its assignments while preserving the hotel records.
alter table public.hoteles
  drop constraint hoteles_zona_id_fkey,
  add constraint hoteles_zona_id_fkey
    foreign key (zona_id) references public.catalogo_zonas(id) on delete set null;
