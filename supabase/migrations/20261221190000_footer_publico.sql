create table public.footer_publico (
  id smallint primary key check (id = 1),
  version integer not null default 0,
  privacy_path text not null default 'aviso-privacidad.pdf',
  config jsonb not null default '{}'::jsonb,
  translations jsonb not null default '{}'::jsonb
);
insert into public.footer_publico(id) values (1);
alter table public.footer_publico enable row level security;
revoke all on public.footer_publico from public, anon, authenticated;
grant select on public.footer_publico to anon, authenticated;
create policy footer_lectura on public.footer_publico for select to anon, authenticated using (true);
grant select, update on public.footer_publico to service_role;

create view public.destinos_footer with (security_invoker=true) as
  select d.id, d.nombre from public.catalogo_destinos d
  where d.activo and exists (
    select 1 from public.hoteles h where h.catalogo_destino_id=d.id and h.activo
  );
grant select on public.destinos_footer to anon, authenticated;
