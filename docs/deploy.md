# Despliegue: alta de un gimnasio nuevo

Cada gimnasio tiene su propia app y su propia base de datos (ver [ADR 0004](adr/0004-despliegue-por-cliente-supabase.md)). Esta guía usa **Supabase** para la base y **Vercel** para la app; otro hosting de Node sirve igual, cambiando el paso 2.

> La primera vez, sigue la guía con un gimnasio de prueba ("staging") y completa la sección [Verificar antes del primer cliente](#verificar-antes-del-primer-cliente).

## 1. Base de datos (Supabase)

1. Crea un proyecto nuevo en Supabase, uno por gimnasio (p. ej. `gym-acme`). Usa la región más cercana al gimnasio y guarda la contraseña de la base en tu gestor de contraseñas.
2. Usa un **plan pago** para clientes reales. Al momento de escribir esto, los proyectos gratuitos se pausan por inactividad y no incluyen respaldos diarios; revisa la página de precios de Supabase.
3. **Desactiva la Data API** (en _Project Settings → Data API_). La app no la usa. Además, las migraciones activan RLS en todas las tablas, así que aunque quedara encendida no expondría datos.
4. Copia las conexiones (botón _Connect_):
   - **Transaction pooler** (puerto 6543) → será `DATABASE_URL`.
   - **Direct connection** (puerto 5432), o el **Session pooler** si tu red no tiene IPv6 → será `DIRECT_URL`.

## 2. App (Vercel)

1. Crea un proyecto nuevo importando este repositorio (uno por gimnasio).
2. **Build command:** `pnpm build:production`. Aplica las migraciones pendientes a la base de ese gimnasio y luego compila.
3. **Variables de entorno** (Production):

   | Variable             | Valor                                                             |
   | -------------------- | ----------------------------------------------------------------- |
   | `DATABASE_URL`       | Transaction pooler de Supabase                                    |
   | `DIRECT_URL`         | Direct connection o Session pooler                                |
   | `BETTER_AUTH_SECRET` | Una clave **nueva** para este gimnasio: `openssl rand -base64 32` |
   | `BETTER_AUTH_URL`    | La dirección pública, p. ej. `https://acme.tuapp.com`             |
   | `APP_TIME_ZONE`      | Zona horaria del gimnasio, p. ej. `America/Bogota`                |
   | `GYM_NAME`           | Nombre del gimnasio (sale en los recibos), p. ej. `Acme Fitness`  |

   Nunca reutilices `BETTER_AUTH_SECRET` entre gimnasios ni lo subas al repositorio.

4. Asigna el dominio (p. ej. `acme.tuapp.com`) y despliega.

## 3. Cuenta del dueño

Desde tu computadora, apuntando a la base del gimnasio (usa la conexión directa):

```bash
DATABASE_URL="<DIRECT_URL del gimnasio>" \
BETTER_AUTH_SECRET="<la misma clave del paso 2>" \
BETTER_AUTH_URL="https://acme.tuapp.com" \
pnpm user:create --role owner
```

Te pedirá email, nombre y contraseña. Comunícale la contraseña al dueño por un canal privado; desde la app, en **Users**, él crea las cuentas de su personal.

**Nunca** corras `pnpm db:seed` contra un gimnasio: está bloqueado para bases que no sean locales.

## 4. Comprobar

- [ ] `https://acme.tuapp.com` redirige a `/login`.
- [ ] El dueño entra y ve el dashboard y la sección **Users**.
- [ ] Una contraseña incorrecta muestra "Invalid email or password.".
- [ ] En Supabase (_Database → Backups_) aparecen los respaldos programados.

## Actualizar a todos los gimnasios

Al publicar una versión nueva (merge a `main`), cada proyecto de Vercel se vuelve a desplegar y `build:production` aplica las migraciones a **su** base. Revisa que todos los despliegues terminen bien. Si uno falla en la migración, ese gimnasio sigue con la versión anterior hasta que se corrija.

Reglas para migraciones, porque se aplican a bases con datos reales:

- Nunca editar una migración ya aplicada.
- Preferir cambios compatibles (agregar columnas con valor por defecto antes que renombrar o borrar).
- Toda tabla nueva activa RLS en la misma migración (`ALTER TABLE "X" ENABLE ROW LEVEL SECURITY;`).

## Verificar antes del primer cliente

Puntos que dependen del proveedor y no se pueden probar en local:

1. **SSL.** La versión de `pg` instalada trata `sslmode=require` como `verify-full`, es decir, exige verificar el certificado del servidor. Si la conexión falla por el certificado, descarga el certificado de Supabase (_Project Settings → Database → SSL_) y agrégalo con `sslrootcert`, o, como último recurso, usa `uselibpqcompat=true&sslmode=require` (cifra, pero sin verificar el servidor).
2. **Pooler en modo transaction.** Comprueba que la app funciona con `DATABASE_URL` en el puerto 6543: navegar, crear un plan, asignar una membresía. Si aparecen errores de _prepared statements_, cambia `DATABASE_URL` al Session pooler.
3. **Límite de intentos del login.** Está activo en producción y usa la IP del cliente (cabecera `x-forwarded-for`, que Vercel completa correctamente). Prueba 4 logins fallidos seguidos: el cuarto debe responder "Too many attempts". En otro hosting, si todos los usuarios comparten el límite o el log de la app advierte que no puede determinar la IP, configura `advanced.ipAddress` en `src/lib/auth/server.ts` (ver ADR 0003).
4. **Restaurar un respaldo** del proyecto de staging, para saber hacerlo antes de necesitarlo.
