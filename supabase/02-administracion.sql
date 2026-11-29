-- Kipu · funciones de administración (ejecutar después de schema.sql)
-- Supabase → SQL Editor → New query → pegar todo → Run.

-- ¿Ya existe un administrador? (la pantalla de ingreso lo usa para ofrecer "crear administrador" solo la primera vez)
create or replace function public.hay_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where rol = 'admin');
$$;
grant execute on function public.hay_admin() to anon, authenticated;

-- El administrador asigna una contraseña nueva a un usuario (por ejemplo, si la olvidó)
create or replace function public.admin_cambiar_clave(uid uuid, clave text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede cambiar contraseñas de otros usuarios'; end if;
  if length(coalesce(clave, '')) < 8 then raise exception 'La contraseña debe tener al menos 8 caracteres'; end if;
  update auth.users set encrypted_password = extensions.crypt(clave, extensions.gen_salt('bf')), updated_at = now() where id = uid;
end $$;
revoke all on function public.admin_cambiar_clave(uuid, text) from public, anon;
grant execute on function public.admin_cambiar_clave(uuid, text) to authenticated;

-- El administrador elimina un usuario (su perfil y accesos se borran en cascada)
create or replace function public.admin_borrar_usuario(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede eliminar usuarios'; end if;
  if uid = auth.uid() then raise exception 'No puedes eliminar tu propio usuario'; end if;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.admin_borrar_usuario(uuid) from public, anon;
grant execute on function public.admin_borrar_usuario(uuid) to authenticated;
