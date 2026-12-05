# gym-app

Sistema de gestión para gimnasios: miembros, planes, membresías, cobros, asistencia y reportes.

- **Miembros, planes y membresías**, con renovación sin cortes y avisos de vencimiento.
- **Cobro completo por adelantado** al asignar cada plan, con método de pago y recibo imprimible. Los errores se corrigen cancelando la membresía.
- **Check-in** en recepción: solo entra quien tiene una membresía vigente, una vez por día.
- **Reportes mensuales** y exportación a CSV (Excel / Google Sheets).
- **Login** con roles dueño y recepción ([ADR 0003](docs/adr/0003-autenticacion-better-auth.md)).

Construido con Next.js 16, TypeScript, Tailwind CSS, shadcn/ui, Prisma 7 y PostgreSQL. Ver [docs/adr/0001-stack-y-arquitectura.md](docs/adr/0001-stack-y-arquitectura.md) para el porqué de cada decisión y [docs/funcionalidades.md](docs/funcionalidades.md) para el detalle de lo que hace el sistema.

## Requisitos

| Herramienta                                                       | Versión                 |
| ----------------------------------------------------------------- | ----------------------- |
| [Node.js](https://nodejs.org)                                     | 24 LTS o superior       |
| [pnpm](https://pnpm.io/installation)                              | 12 (`npm i -g pnpm@12`) |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | corriendo               |
| [Git](https://git-scm.com)                                        | cualquiera reciente     |

## Levantar el proyecto en local (≈10 minutos)

```bash
# 1. Clonar e instalar dependencias (también genera el cliente Prisma)
git clone <url-del-repo> gym-app
cd gym-app
pnpm install

# 2. Variables de entorno (y una clave propia para el login)
cp .env.example .env
#    En .env, reemplaza BETTER_AUTH_SECRET por el resultado de:
openssl rand -base64 32

# 3. Base de datos: levantar Postgres, aplicar migraciones y cargar datos de prueba
pnpm db:up
pnpm db:migrate
pnpm db:seed

# 4. Arrancar la app
pnpm dev
```

Abre <http://localhost:3000>: te pedirá iniciar sesión. El seed crea dos usuarios de prueba (solo para local):

| Rol                 | Email            | Contraseña           |
| ------------------- | ---------------- | -------------------- |
| Dueño (`owner`)     | `owner@gym.test` | `owner-password-123` |
| Recepción (`staff`) | `staff@gym.test` | `staff-password-123` |

El dueño puede hacer todo. Recepción gestiona miembros y membresías, pero no borra, no toca los planes ni administra usuarios. Ver [ADR 0003](docs/adr/0003-autenticacion-better-auth.md).

Para correr los tests E2E la primera vez, instala el navegador de Playwright:

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```

Los E2E usan una base de datos aparte (`E2E_DATABASE_URL`, por defecto `gym_test`), que se crea sola y se **vacía en cada corrida**; tus datos de desarrollo no se tocan.

### Problemas comunes

- **El puerto 5432 ya está en uso** (tienes otro PostgreSQL instalado): en `.env` cambia `DB_PORT=5433` y el puerto de `DATABASE_URL` a `5433`. Luego `docker compose down && pnpm db:up`.
- **`Variables de entorno inválidas` al arrancar**: falta `.env` o alguna variable está mal (p. ej. `BETTER_AUTH_SECRET` con menos de 32 caracteres). Compáralo con `.env.example`.
- **`localhost:3000` muestra otra app**: hay otro servidor en ese puerto. Usa `pnpm dev --port 3001`.
- **`tsc` se queja de rutas que no existen**: usa `pnpm typecheck` (regenera los tipos de rutas de Next.js antes).

## Scripts

| Script                  | Qué hace                                                    |
| ----------------------- | ----------------------------------------------------------- |
| `pnpm dev`              | Servidor de desarrollo con hot reload                       |
| `pnpm build`            | Build de producción                                         |
| `pnpm build:production` | Aplica migraciones y compila (lo usa el hosting)            |
| `pnpm start`            | Sirve el build de producción                                |
| `pnpm lint`             | ESLint (incluye reglas de arquitectura)                     |
| `pnpm typecheck`        | Genera tipos de rutas y verifica TypeScript                 |
| `pnpm test`             | Tests unitarios con Vitest (una pasada)                     |
| `pnpm test:watch`       | Vitest en modo watch                                        |
| `pnpm test:e2e`         | Tests end-to-end con Playwright (levanta la app en el 3100) |
| `pnpm format`           | Formatea el código con Prettier                             |
| `pnpm format:check`     | Verifica el formato sin modificar archivos                  |
| `pnpm db:up`            | Levanta PostgreSQL en Docker y espera a que esté listo      |
| `pnpm db:migrate`       | Crea y aplica migraciones de Prisma                         |
| `pnpm db:deploy`        | Aplica migraciones pendientes sin borrar nada (producción)  |
| `pnpm db:generate`      | Regenera el cliente Prisma (tras cambiar el schema)         |
| `pnpm db:seed`          | Carga datos de prueba (borra los existentes)                |
| `pnpm db:studio`        | Abre Prisma Studio para explorar la base de datos           |
| `pnpm user:create`      | Crea un usuario (p. ej. el dueño de una instalación nueva)  |

Para desplegar un gimnasio nuevo (Supabase + hosting), ver [docs/deploy.md](docs/deploy.md).

Para detener la base de datos: `docker compose down` (los datos se conservan en un volumen; `docker compose down -v` los borra).

## Estructura

```
src/
  app/            rutas y páginas (sin lógica de negocio)
  features/       una carpeta por feature: actions → service → repository
  components/ui/  componentes shadcn/ui
  lib/            compartido: db, env, fechas, dinero, CSV, auth
prisma/           schema, migraciones y seed
tests/e2e/        tests Playwright
docs/adr/         decisiones de arquitectura
```

Las reglas de arquitectura y de trabajo están en [CLAUDE.md](CLAUDE.md).
