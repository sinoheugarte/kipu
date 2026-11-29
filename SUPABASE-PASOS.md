# Kipu · Crear la base de datos en Supabase

Tiempo aproximado: 10 minutos. Plan gratuito.

## 1. Crear la cuenta
1. Entra a https://supabase.com y pulsa **Start your project**.
2. Regístrate. Lo más simple es **Continue with GitHub** (con tu cuenta `sinoheugarte`).

## 2. Crear el proyecto
1. Pulsa **New project**.
2. **Name:** `kipu`
3. **Database Password:** pulsa *Generate a password* y **guárdala en un lugar seguro** (no la envíes por el chat; Kipu no la necesita).
4. **Region:** *South America (São Paulo)*, la más cercana a Perú.
5. Pulsa **Create new project** y espera 1–2 minutos.

## 3. Crear las tablas y la seguridad
1. En el menú de la izquierda abre **SQL Editor** y pulsa **New query**.
2. Abre el archivo `supabase/schema.sql` de esta carpeta, copia **todo** su contenido y pégalo.
3. Pulsa **Run**. Debe decir *Success. No rows returned*.

## 4. Permitir el ingreso con usuario y contraseña
1. Menú **Authentication** → **Sign In / Providers** (o *Providers*) → **Email**.
2. Desactiva **Confirm email** y guarda.
   (Así los usuarios que crees desde Kipu pueden entrar de inmediato, sin correo de confirmación.)

## 5. Enviarme los dos datos públicos
Menú **Project Settings** (engranaje) → **API** (o *Data API* / *API Keys*):
- **Project URL** — algo como `https://abcdefghijk.supabase.co`
- **anon public** key (en la versión nueva aparece como **Publishable key**, empieza con `sb_publishable_…`)

Estos dos datos son públicos: van dentro de la app y no dan acceso a nada sin usuario y contraseña.

> **Nunca envíes** la clave **service_role** / **Secret key** ni la contraseña de la base de datos.

## 6. Tu usuario administrador
Cuando la app esté lista, el **primer usuario que se registre** queda como **administrador**. Ese serás tú.
