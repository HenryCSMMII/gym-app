# ADR 0004: Una instalación por gimnasio, con Supabase como base de datos

- **Estado:** Aceptado
- **Fecha:** 2026-12-05

## Contexto

La app se vende a gimnasios. Había dos modelos posibles: un solo sistema compartido por todos los gimnasios (multi-tenant) o una instalación independiente por cliente. Además hace falta una base de datos administrada en producción, con respaldos.

## Decisión

### Modelo B: una instalación por gimnasio

Cada gimnasio tiene **su propia app desplegada y su propia base de datos**. El código es el mismo para todos; lo que cambia son las variables de entorno.

- A favor: datos totalmente separados entre clientes (sin riesgo de que un gimnasio vea datos de otro) y casi sin cambios de código (no hay que agregar "gimnasio" a cada tabla). La zona horaria (`APP_TIME_ZONE`) es naturalmente una por gimnasio.
- En contra: cada actualización se despliega en cada cliente, y cada uno aplica sus migraciones. Con muchos clientes conviene automatizar el alta y el despliegue.

### Supabase, solo como PostgreSQL administrado

Usamos Supabase como **un PostgreSQL en la nube** (respaldos, conexión cifrada, panel), no su SDK ni su login (ver ADR 0003). La app sigue hablando con la base solo mediante Prisma, así que **no cambia ninguna feature**. En local se sigue usando Docker.

Cambios necesarios:

1. **Dos conexiones.** `DATABASE_URL` es el _pooler_ de Supabase (para la app). `DIRECT_URL` es una conexión directa (o el pooler en modo _session_), solo para migraciones. `prisma7.config.ts` usa `DIRECT_URL` si existe.
2. **Cerrar la Data API de Supabase.** Supabase expone las tablas de `public` por una API REST con claves públicas. La migración `enable_row_level_security` activa RLS sin políticas en todas las tablas: esa API no puede leer ni escribir nada, y Prisma (dueño de las tablas) no se ve afectado. Además se desactiva la Data API en el panel. **Toda tabla nueva debe activar RLS en su migración.**
3. **Migraciones en producción** con `prisma migrate deploy` (`pnpm db:deploy`), nunca `migrate dev`. El hosting compila con `pnpm build:production` (migra y luego compila).
4. **El seed se niega a correr** si `DATABASE_URL` no es local o si `NODE_ENV=production`, porque borra todo y crea usuarios con contraseñas conocidas.

_Alternativas consideradas:_ Neon, AWS RDS o el Postgres de Railway sirven igual (el código no depende de Supabase salvo el punto 2, que es inofensivo en otros proveedores). Se eligió Supabase por su panel y sus respaldos incluidos en el plan pago.

## Consecuencias

- Alta de un cliente: ver `docs/deploy.md`.
- Hay que verificar en un proyecto de prueba (staging) antes del primer cliente: la conexión SSL, el pooler en modo _transaction_ y la IP que recibe el límite de intentos del login. La guía indica qué revisar.
- Si más adelante conviene un sistema compartido (modelo A), habrá que agregar `gymId` a las tablas y filtrar por él en cada repository: es un cambio grande que este ADR evita por ahora.
