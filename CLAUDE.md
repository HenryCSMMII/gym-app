# gym-app

Sistema de gestión para gimnasios: miembros, planes y membresías. Proyecto para cliente; prioriza código claro, tipado y testeado sobre atajos.

@AGENTS.md

## Stack

- **Next.js 16** (App Router, Turbopack, `cacheComponents` activado) · React 19 · TypeScript strict
- **Tailwind CSS v4** (configuración en `src/app/globals.css`, no hay `tailwind.config.js`)
- **shadcn/ui** estilo `base-nova` sobre **Base UI** (no Radix). Para formularios se usa `field`, no `form` (no existe en este estilo)
- **Prisma 7** + **PostgreSQL 16** (Docker en local), driver adapter `@prisma/adapter-pg`
- **Zod 4** · **Vitest 5** + Testing Library · **Playwright** · Prettier · ESLint 10 (flat config)
- pnpm 12 · Node 24+ LTS

## Arquitectura

Organizada por **features** (`src/features/<feature>/`). Flujo de una petición:

```
app/ (página)  →  actions.ts  →  service.ts  →  repository.ts  →  Prisma (db)
                  valida (Zod)    reglas negocio   único acceso a BD
```

| Capa            | Responsabilidad                                                                    | No debe                                          |
| --------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------ |
| `src/app/`      | Rutas, layouts y composición de componentes                                        | Contener lógica de negocio ni acceder a datos    |
| `actions.ts`    | Server Actions: validar TODA entrada con Zod, (auth), llamar al service, revalidar | Usar Prisma ni implementar reglas de negocio     |
| `service.ts`    | Casos de uso y reglas de negocio; recibe datos ya validados                        | Importar Prisma/`@/lib/db` ni conocer Next.js    |
| `repository.ts` | Consultas Prisma con nombres del dominio; devolver solo los campos necesarios      | Decidir reglas de negocio                        |
| `schemas.ts`    | Esquemas Zod y tipos derivados (`z.infer`)                                         | Tener efectos secundarios                        |
| `components/`   | UI de la feature                                                                   | Importar el repository o el service directamente |

Reglas (las dos primeras las verifica ESLint):

1. **Solo `src/features/*/repository.ts` importa `@/lib/db`.**
2. **Las features no se importan entre sí.** Lo compartido va a `src/lib/` (y se discute antes).
3. `src/app/` no contiene lógica de negocio.
4. Toda entrada externa (FormData, params, searchParams) se valida con Zod en el servidor. Una Server Action es un endpoint POST público.
5. Las Server Actions devuelven solo lo que la UI necesita, nunca registros crudos.
6. Variables de entorno: usar `env` de `@/lib/env` (validado con Zod), no `process.env`. Variable nueva → agregarla a `env.ts` y `.env.example`.
7. Dinero en centavos (`Int`), nunca `Float`.

## Estructura

```
src/app/(dashboard)/   rutas con sidebar (route group: no afecta la URL)
src/features/<f>/      actions · service · repository · schemas · components/
src/components/ui/     shadcn (generado; se puede editar)
src/components/layout/ layout compartido (sidebar)
src/lib/               db.ts (Prisma singleton) · env.ts · utils.ts
src/generated/prisma/  cliente Prisma generado (ignorado por git, NO editar)
prisma/                schema.prisma · migrations/ · seed.ts
prisma7.config.ts      config de la CLI de Prisma (URL de BD, seed)
tests/e2e/             tests Playwright
```

Tests unitarios: junto al código, `*.test.ts(x)` dentro de `src/`.

## Comandos

```bash
pnpm dev            # servidor de desarrollo (http://localhost:3000)
pnpm typecheck      # next typegen + tsc --noEmit
pnpm lint           # ESLint (incluye reglas de arquitectura)
pnpm test           # Vitest (una pasada)
pnpm test:e2e       # Playwright (levanta la app en el puerto 3100)
pnpm format         # Prettier
pnpm build          # build de producción

pnpm db:up          # levanta Postgres (Docker)
pnpm db:migrate     # crea/aplica migraciones (prisma migrate dev)
pnpm db:generate    # regenera el cliente Prisma
pnpm db:seed        # datos de prueba (idempotente: borra y recrea)
pnpm db:studio      # UI para explorar la BD
```

## Particularidades de las versiones instaladas

- **Prisma 7**: la config está en `prisma7.config.ts` (nombre nuevo; `prisma.config.ts` es legacy). No carga `.env` solo (usa `dotenv`). `migrate dev` **no** regenera el cliente ni corre el seed: tras cambiar el schema, `pnpm db:migrate && pnpm db:generate`. Importar desde `@/generated/prisma/client`, no desde `@prisma/client`.
- **Next 16**: los tipos de rutas (`PageProps`, `LayoutProps<"/">`) se generan en `.next/`; si `tsc` se queja de rutas inexistentes, usa `pnpm typecheck`. `next lint` no existe; se usa `eslint`.
- **Cache Components** está activo: el renderizado es dinámico por defecto; lo cacheable se marca explícitamente (`"use cache"`). Consultar `node_modules/next/dist/docs/` antes de usar APIs de caché.
- Puerto de Postgres configurable con `DB_PORT` (en `.env`). Ver `.env.example`.

## Reglas de trabajo

- **Antes de dar una tarea por terminada**: `pnpm typecheck`, `pnpm lint` y `pnpm test` en verde (y `pnpm test:e2e` si tocaste UI o rutas). Si algo falla, dilo; no lo ocultes.
- **No instalar dependencias sin preguntar** primero (explica para qué y alternativas).
- **Commits con Conventional Commits**: `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`… con scope opcional (`feat(members): …`).
- Lógica de negocio nueva → test en Vitest del service.
- No commitear `.env` ni secretos. No editar `src/generated/` ni migraciones ya aplicadas.
- Decisiones de arquitectura relevantes → nuevo ADR en `docs/adr/`.
