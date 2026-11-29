-- Kipu · esquema de base de datos para Supabase (PostgreSQL)
-- Ejecutar completo en: Supabase → SQL Editor → New query → pegar → Run.
-- Seguridad: cada fila lleva su empresa y las reglas (RLS) solo dejan leer o escribir
-- a los miembros de esa empresa; los administradores ven todas.

-- ── Empresas (clientes) ─────────────────────────────────────────────
create table if not exists public.empresas (
  id          uuid primary key default gen_random_uuid(),
  razon       text not null,
  ruc         text,
  direccion   text,
  modulos     jsonb not null default '{"contabilidad": true, "planilla": true}'::jsonb,
  activo      boolean not null default true,
  creado      timestamptz not null default now()
);

-- ── Perfiles: uno por usuario de Supabase Auth ──────────────────────
-- rol: 'admin' ve y administra todas las empresas; 'usuario' solo las suyas.
create table if not exists public.perfiles (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  usuario     text not null unique,
  nombre      text,
  rol         text not null default 'usuario' check (rol in ('admin', 'usuario')),
  activo      boolean not null default true,
  creado      timestamptz not null default now()
);

-- ── Acceso de cada usuario a cada empresa ───────────────────────────
-- permiso: 'editor' registra y modifica; 'lectura' solo consulta.
create table if not exists public.miembros (
  user_id     uuid not null references public.perfiles(user_id) on delete cascade,
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  permiso     text not null default 'editor' check (permiso in ('editor', 'lectura')),
  primary key (user_id, empresa_id)
);

-- ── Datos de cada empresa ───────────────────────────────────────────
-- Documentos JSON agrupados por colección: asientos, compras, ventas, obreros, semanas, config…
create table if not exists public.registros (
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  coleccion   text not null,
  id          text not null,
  data        jsonb not null,
  version     integer not null default 1,
  actualizado timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  primary key (empresa_id, coleccion, id)
);
create index if not exists registros_coleccion on public.registros (empresa_id, coleccion);

-- Versión y fecha se actualizan solas en cada cambio (sirve para detectar ediciones simultáneas)
create or replace function public.registros_tocar() returns trigger language plpgsql as $$
begin
  new.version := coalesce(old.version, 0) + 1;
  new.actualizado := now();
  new.actualizado_por := auth.uid();
  return new;
end $$;
drop trigger if exists registros_tocar on public.registros;
create trigger registros_tocar before update on public.registros for each row execute function public.registros_tocar();

-- ── Funciones de permiso (security definer evita recursión en las reglas) ──
create or replace function public.es_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where user_id = auth.uid() and rol = 'admin' and activo);
$$;
create or replace function public.puede_ver(e uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.es_admin() or exists (
    select 1 from miembros m join perfiles p on p.user_id = m.user_id
    where m.user_id = auth.uid() and m.empresa_id = e and p.activo);
$$;
create or replace function public.puede_editar(e uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.es_admin() or exists (
    select 1 from miembros m join perfiles p on p.user_id = m.user_id
    where m.user_id = auth.uid() and m.empresa_id = e and m.permiso = 'editor' and p.activo);
$$;

-- ── Alta automática del perfil ──────────────────────────────────────
-- El primer usuario que se registra queda como administrador; los siguientes, como usuarios.
-- El nombre de usuario se toma de los metadatos de registro (o de la parte del correo antes de @).
create or replace function public.nuevo_usuario() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (user_id, usuario, nombre, rol)
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data->>'usuario', split_part(new.email, '@', 1))),
    coalesce(new.raw_user_meta_data->>'nombre', ''),
    case when exists (select 1 from perfiles where rol = 'admin') then 'usuario' else 'admin' end
  );
  return new;
end $$;
drop trigger if exists nuevo_usuario on auth.users;
create trigger nuevo_usuario after insert on auth.users for each row execute function public.nuevo_usuario();

-- ── Reglas de seguridad (Row Level Security) ────────────────────────
alter table public.empresas  enable row level security;
alter table public.perfiles  enable row level security;
alter table public.miembros  enable row level security;
alter table public.registros enable row level security;

drop policy if exists empresas_ver on public.empresas;
create policy empresas_ver on public.empresas for select using (public.puede_ver(id));
drop policy if exists empresas_admin on public.empresas;
create policy empresas_admin on public.empresas for all using (public.es_admin()) with check (public.es_admin());

drop policy if exists perfiles_ver on public.perfiles;
create policy perfiles_ver on public.perfiles for select using (user_id = auth.uid() or public.es_admin());
drop policy if exists perfiles_admin on public.perfiles;
create policy perfiles_admin on public.perfiles for update using (public.es_admin()) with check (public.es_admin());
drop policy if exists perfiles_admin_borrar on public.perfiles;
create policy perfiles_admin_borrar on public.perfiles for delete using (public.es_admin());

drop policy if exists miembros_ver on public.miembros;
create policy miembros_ver on public.miembros for select using (user_id = auth.uid() or public.es_admin());
drop policy if exists miembros_admin on public.miembros;
create policy miembros_admin on public.miembros for all using (public.es_admin()) with check (public.es_admin());

drop policy if exists registros_ver on public.registros;
create policy registros_ver on public.registros for select using (public.puede_ver(empresa_id));
drop policy if exists registros_crear on public.registros;
create policy registros_crear on public.registros for insert with check (public.puede_editar(empresa_id));
drop policy if exists registros_editar on public.registros;
create policy registros_editar on public.registros for update using (public.puede_editar(empresa_id)) with check (public.puede_editar(empresa_id));
drop policy if exists registros_borrar on public.registros;
create policy registros_borrar on public.registros for delete using (public.puede_editar(empresa_id));

-- ── Permisos de la API ──────────────────────────────────────────────
-- Solo los usuarios que iniciaron sesión llegan a las tablas (y aun así, las reglas de arriba filtran por empresa).
-- Necesario si al crear el proyecto quedó desmarcado "Conceder acceso API a nuevas tablas automáticamente".
grant usage on schema public to anon, authenticated;
revoke all on public.empresas, public.perfiles, public.miembros, public.registros from anon;
grant select, insert, update, delete on public.empresas, public.perfiles, public.miembros, public.registros to authenticated;
grant execute on function public.es_admin(), public.puede_ver(uuid), public.puede_editar(uuid) to authenticated;

-- ── Cambios en vivo (otros usuarios ven lo que se guarda sin recargar) ──
do $$ begin
  alter publication supabase_realtime add table public.registros;
exception when duplicate_object then null; end $$;
