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

| Capa            | Responsabilidad                                                                                       | No debe                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `src/app/`      | Rutas, layouts y composición de componentes                                                           | Contener lógica de negocio ni acceder a datos                                           |
| `actions.ts`    | Server Actions: autorizar (`authorize()`), validar TODA entrada con Zod, llamar al service, revalidar | Usar Prisma ni implementar reglas de negocio                                            |
| `service.ts`    | Casos de uso y reglas de negocio; recibe datos ya validados                                           | Importar Prisma/`@/lib/db` ni conocer Next.js                                           |
| `repository.ts` | Consultas Prisma con nombres del dominio; devolver solo los campos necesarios                         | Decidir reglas de negocio                                                               |
| `schemas.ts`    | Esquemas Zod y tipos derivados (`z.infer`)                                                            | Tener efectos secundarios                                                               |
| `components/`   | UI de la feature. Server Components leen vía el service; Client Components mutan vía actions          | Importar el repository; un Client Component no importa el service (salvo `import type`) |

Reglas (las dos primeras las verifica ESLint):

1. **Solo `src/features/*/repository.ts` importa `@/lib/db`.**
2. **Las features no se importan entre sí.** Lo compartido va a `src/lib/` (y se discute antes). Si una feature necesita datos de otra, su repository consulta esas tablas directamente; si una página muestra varias features, la página las compone (p. ej. pasando una como `children`). Ver `docs/adr/0002-feature-memberships.md`.
3. `src/app/` no contiene lógica de negocio.
4. Toda entrada externa (FormData, params, searchParams) se valida con Zod en el servidor. Una Server Action es un endpoint POST público.
5. **Autenticación** (ver `docs/adr/0003-autenticacion-better-auth.md`): cada Server Action empieza con `authorize("<permiso>")` de `@/lib/auth/session`; cada Server Component que lee datos llama a `getCurrentUser()`. Los permisos por rol (`owner`/`staff`) están en `@/lib/auth/permissions`. Ocultar botones según el rol es solo presentación. `src/lib/auth/server.ts` es la única excepción a la regla 1.
6. Las Server Actions devuelven solo lo que la UI necesita, nunca registros crudos.
7. Variables de entorno: usar `env` de `@/lib/env` (validado con Zod), no `process.env`. Variable nueva → agregarla a `env.ts` y `.env.example`.
8. Dinero en centavos (`Int`), nunca `Float`. Moneda: USD. Formatear con `@/lib/format`.
9. La UI está en **inglés** (textos, mensajes, toasts). Comentarios y docs del código, en español.

## Patrones (referencia: `src/features/plans/`)

- **Errores esperados** (duplicado, no encontrado, regla de negocio): el service devuelve `Result` (`ok(data)` / `err("CODIGO")`, en `@/lib/result`), no lanza. La action traduce el código a un mensaje en inglés. Las excepciones son solo para fallos inesperados (los captura `app/(dashboard)/error.tsx`).
- **Formularios**: Client Component con `useActionState` + componentes `Field`. La action devuelve `FormState` (`@/lib/action-state`) con `fieldErrors` y `values` (React resetea el form tras enviar; `values` conserva lo escrito). Éxito → `toast.success` y cerrar el diálogo.
- **Acciones sin formulario** (activar, borrar): devuelven `ActionResult` y se llaman dentro de `useTransition`. Borrados con confirmación (`AlertDialog`).
- **Lecturas de BD en páginas**: Server Component async dentro de `<Suspense>` con un skeleton (Cache Components lo exige para datos no cacheados). Tras mutar: `revalidatePath()` en la action. `params`, `searchParams` y hooks de URL (`usePathname`, `useSearchParams`) también van dentro de `<Suspense>`.
- **Filtros y paginación en la URL** (`?q=&status=&page=`), validados con un esquema Zod con `.catch()` (un valor inválido cae al defecto, no rompe la página). Ver `features/members`.
- **Fechas**: columnas `DATE` → `formatDate` (UTC). Instantes (`createdAt`) → `formatDayInTimeZone(fecha, env.APP_TIME_ZONE)`.
- **Lógica pura compartida servidor/navegador** (cálculos sin BD): en un `rules.ts` de la feature. Un Client Component nunca importa `service.ts` (arrastraría la BD al navegador).
- **"Hoy"**: `todayInTimeZone(env.APP_TIME_ZONE)` de `@/lib/dates`, precedido de `await io()` (de `next/cache`) en Server Components. Los services reciben `today` como parámetro (testeable). Fechas sin hora como strings `"YYYY-MM-DD"` (`IsoDate`).
- **Colores de estado** (`--status-active/expiring/upcoming/expired` en `globals.css`, ver `memberships/components/status-styles.ts`): verde activo, **amarillo** por vencer, azul próxima, **rojo** vencida (pedido del cliente). Validados para daltonismo con el script de la skill dataviz (ΔE 8.9); el amarillo es muy claro sobre blanco, por eso siempre van con ícono + texto; el texto nunca usa el color de estado. Cambiar un color → volver a validar.
- **Indicadores (dashboard)**: `StatTile` de `@/components/stat-tile` (etiqueta · valor · variación con ícono). Cada indicador vive en la feature dueña del dato y la página `app/(dashboard)/page.tsx` los compone. Ingresos = lo **cobrado** en el mes: pagos no anulados por `paidAt`, con meses en `APP_TIME_ZONE` (`startOfDayInTimeZone`).
- **Listas con filtros/orden por columna** (referencia: `/memberships`): todo el estado en la URL (`parseMembershipsQuery` acepta parámetros repetidos como `?plan=a&plan=b`); encabezados con `SortableHeader` (`aria-sort` en el `<th>`, el enlace se llama como la columna) y filtros en el encabezado (`column-filters.tsx`). Los conteos de pestañas respetan los filtros.
- **Layout responsive**: menú arriba en celular, barra lateral desde `md`. Revisar a 390px que no haya scroll horizontal.
- **Auditoría** (ver `docs/adr/0007-auditoria.md`): todo cambio de datos se registra en `AuditLog` **en la misma transacción** que el cambio, desde el repository (`db.$transaction(async (tx) => …)` + `tx.auditLog.create({ data: auditLogData({...}) })`, de `@/lib/audit`). Los services que escriben reciben `actorId` (la action pasa `auth.user.id`; `null` = script). Al editar, `diffChanges` guarda solo lo que cambió; nunca contraseñas. Acción nueva → `AUDIT_ACTIONS` en `@/lib/audit` y su texto en `features/audit/components/audit-labels.ts`. La tabla es de solo agregar (un trigger impide UPDATE/DELETE; vaciarla en local solo con `TRUNCATE`). Dentro de esas transacciones, una consulta a la vez y sin relaciones anidadas en el `select` (Prisma las paraleliza sobre la misma conexión). Solo el dueño la ve (`audit:view`).
- **Borrar vs. desactivar**: lo que tiene historial no se borra: los miembros y usuarios se desactivan, las membresías se cancelan (su pago queda anulado, `voidedAt`).
- **Dinero de una membresía** (ver `docs/adr/0006-pago-unico-por-adelantado.md`): se paga **completa y por adelantado** al asignarla: un solo `Payment` (índice único) por `Membership.priceCents`. No hay saldos ni cuotas. Un error se corrige **cancelando** la membresía (`cancelledAt`, solo el dueño): su pago queda anulado (`voidedAt`). Toda consulta de membresías "que cuentan" (vigentes, solapamientos, check-in, ingresos, renovaciones) filtra `cancelledAt: null`. Métodos de pago y etiquetas en `@/lib/payment-methods`.
- **Exportar a CSV**: con `toCsv` de `@/lib/csv` (BOM, CRLF, escape y protección contra fórmulas). Las descargas son route handlers en `src/app/api/export/` que validan sesión y permiso y responden 401/403 (el proxy no intercepta `/api/*`).
- **Impresión**: lo que no debe salir en papel lleva `print:hidden` (el menú lateral ya lo tiene). Ver el recibo en `features/payments/components/payment-receipt.tsx`.
- **Tests**: `service.test.ts` con el repository mockeado (`vi.mock("./repository")`), `schemas.test.ts` para conversiones, y un E2E por flujo principal en `tests/e2e/`.

## Estructura

```
src/app/(dashboard)/   rutas con sidebar (route group: no afecta la URL)
src/features/<f>/      actions · service · repository · schemas · components/ (· rules.ts)
src/components/ui/     shadcn (generado; se puede editar)
src/components/layout/ layout compartido (sidebar)
src/lib/               db.ts · env.ts · dates.ts · format.ts · money.ts · csv.ts · payment-methods.ts · audit.ts · result.ts · action-state.ts · utils.ts · auth/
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
pnpm db:deploy      # aplica migraciones pendientes (producción; nunca migrate dev)
pnpm build:production # migra y compila (build command del hosting)
pnpm db:generate    # regenera el cliente Prisma
pnpm db:seed        # datos de prueba (idempotente: borra y recrea)
pnpm db:studio      # UI para explorar la BD
pnpm user:create    # crea un usuario (contraseña por terminal o USER_PASSWORD)
```

## Particularidades de las versiones instaladas

- **Prisma 7**: la config está en `prisma7.config.ts` (nombre nuevo; `prisma.config.ts` es legacy). No carga `.env` solo (usa `dotenv`). `migrate dev` **no** regenera el cliente ni corre el seed: tras cambiar el schema, `pnpm db:migrate && pnpm db:generate`. Importar desde `@/generated/prisma/client`, no desde `@prisma/client`.
- **Next 16**: los tipos de rutas (`PageProps`, `LayoutProps<"/">`) se generan en `.next/`; si `tsc` se queja de rutas inexistentes, usa `pnpm typecheck`. `next lint` no existe; se usa `eslint`.
- **Cache Components** está activo: el renderizado es dinámico por defecto; lo cacheable se marca explícitamente (`"use cache"`). Consultar `node_modules/next/dist/docs/` antes de usar APIs de caché.
  - No usar `db.$transaction([...])` en lecturas que se renderizan: Prisma genera un UUID aleatorio y Next lo rechaza en el prerender (`blocking-prerender-crypto`). Para listas, `Promise.all`.
  - Next conserva la página anterior **oculta en el DOM** (navegación instantánea al volver). En Playwright, si un texto existe en ambas páginas, filtra con `{ visible: true }` o usa un rol más específico.
- Puerto de Postgres configurable con `DB_PORT` (en `.env`). Ver `.env.example`.
- **Producción**: una instalación (app + base Supabase) por gimnasio; guía en `docs/deploy.md`, decisión en `docs/adr/0004-despliegue-por-cliente-supabase.md`. Las migraciones usan `DIRECT_URL` si existe (la app usa `DATABASE_URL`, el pooler). **Toda tabla nueva activa RLS en su migración** (`ALTER TABLE "X" ENABLE ROW LEVEL SECURITY;`) para que la Data API de Supabase no la exponga. El seed se niega a correr contra bases no locales.
- **E2E usan otra base** (`E2E_DATABASE_URL`, debe terminar en `_test`): el global setup de Playwright la migra y la **vacía** en cada corrida; la app de E2E corre en el puerto 3100 conectada a ella. Nunca apuntarla a la base de desarrollo. Los tests corren de a uno (`workers: 1`) y cada archivo vacía la base en su `beforeAll` (menos los usuarios); para preparar datos rápido usa `tests/e2e/db.ts`. Los specs corren con la sesión del dueño (proyecto `setup` → `tests/e2e/.auth/`); para otro rol, `test.use({ storageState: E2E_USERS.staff.storageState })`.

## Reglas de trabajo

- **Antes de dar una tarea por terminada**: `pnpm typecheck`, `pnpm lint` y `pnpm test` en verde (y `pnpm test:e2e` si tocaste UI o rutas). Si algo falla, dilo; no lo ocultes.
- **No instalar dependencias sin preguntar** primero (explica para qué y alternativas).
- **Commits con Conventional Commits**: `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`… con scope opcional (`feat(members): …`).
- Lógica de negocio nueva → test en Vitest del service.
- No commitear `.env` ni secretos. No editar `src/generated/` ni migraciones ya aplicadas.
- Decisiones de arquitectura relevantes → nuevo ADR en `docs/adr/`.
