-- Editors may change publication status without broader UPDATE privileges.
create function public.cambiar_estado_destino_admin(p_destino_id bigint, p_activo boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  estado boolean;
begin
  if not coalesce(public.es_administrador_actual() or public.has_permission('destinos.edit'), false) then
    raise insufficient_privilege using message = 'No tienes permiso para editar destinos.';
  end if;
  if p_activo is null then raise exception 'Estado no válido.'; end if;
  update public.catalogo_destinos set activo = p_activo where id = p_destino_id
    returning activo into estado;
  if not found then raise exception 'No se encontró el destino.'; end if;
  return estado;
end;
$$;
revoke all on function public.cambiar_estado_destino_admin(bigint, boolean) from public, anon;
grant execute on function public.cambiar_estado_destino_admin(bigint, boolean) to authenticated;
