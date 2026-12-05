# ADR 0001: Stack tecnológico y arquitectura base

- **Estado:** Aceptado
- **Fecha:** 2026-12-04

## Contexto

Construimos para un cliente un sistema de gestión de gimnasios (miembros, planes, membresías) que crecerá con nuevas funcionalidades (pagos, asistencia, reportes). Necesitamos:

- Un stack estable, popular y con buena documentación, para que cualquier desarrollador (o asistente de IA) pueda incorporarse rápido.
- Seguridad de tipos de punta a punta, desde la base de datos hasta la UI.
- Una arquitectura que mantenga la lógica de negocio separada del framework y fácil de testear.
- Un entorno local reproducible en minutos.

## Decisiones

### Framework: Next.js 16 (App Router) + TypeScript strict

Un solo proyecto para frontend y backend: Server Components para leer datos y Server Actions para mutarlos, sin mantener una API REST aparte. TypeScript en modo `strict` detecta errores en compilación.

_Alternativas consideradas:_ SPA (Vite + React) con API separada (Express/Nest): más piezas que desplegar y sincronizar para un sistema de este tamaño. Remix/React Router: viable, pero con menor ecosistema y comunidad.

### UI: Tailwind CSS v4 + shadcn/ui (Base UI)

shadcn/ui copia el código de los componentes al repositorio (`src/components/ui/`): son nuestros, accesibles y modificables, sin depender de una librería cerrada. Usamos el estilo por defecto actual, `base-nova`, construido sobre Base UI. Los formularios se construyen con el componente `field`, porque `form` ya no se publica para este estilo.

### Datos: PostgreSQL 16 + Prisma 7

PostgreSQL es la base relacional de referencia y los datos del dominio (miembros ↔ membresías ↔ planes) son claramente relacionales. Prisma ofrece un schema declarativo, migraciones versionadas en git y un cliente tipado generado a partir del schema. En Prisma 7 la conexión se hace mediante un _driver adapter_ (`@prisma/adapter-pg`) y la configuración de la CLI vive en `prisma7.config.ts`.

En local, Postgres corre en Docker (`docker-compose.yml`) para que todos usen la misma versión sin instalar nada en el sistema. El puerto del host es configurable (`DB_PORT`) porque es común tener otro Postgres usando el 5432.

Convenciones del modelo: ids `cuid()`, dinero en centavos (`Int`) para evitar errores de redondeo, fechas de membresía como `DATE` (sin hora) y relaciones con `onDelete: Restrict` para no perder historial por accidente.

_Alternativas consideradas:_ Drizzle ORM (más cercano a SQL y liviano, pero menos familiar para el equipo y con migraciones menos guiadas); SQLite (más simple, pero distinto de producción).

### Validación: Zod

Una sola definición produce la validación en tiempo de ejecución y el tipo TypeScript (`z.infer`). Se usa para toda entrada externa y para las variables de entorno (`src/lib/env.ts`), de modo que una configuración inválida falla al arrancar y no en mitad de una petición.

### Calidad: Vitest, Playwright, ESLint, Prettier

- **Vitest**: tests unitarios rápidos, compatibles con la configuración de Vite/TypeScript. Prioridad: testear los `service.ts` (reglas de negocio).
- **Playwright**: tests end-to-end en un navegador real para los flujos críticos.
- **ESLint** (flat config) y **Prettier** (con orden automático de clases de Tailwind): estilo uniforme sin discusiones en las revisiones de código.

### Arquitectura: organización por features en capas

```
src/app/ (rutas)  →  actions.ts  →  service.ts  →  repository.ts  →  Prisma
```

- **app/**: solo rutas, layouts y composición. Sin lógica de negocio.
- **actions.ts**: Server Actions. Son endpoints públicos, así que validan toda entrada con Zod (y, más adelante, autenticación y permisos) antes de llamar al service.
- **service.ts**: casos de uso y reglas de negocio. No conoce Next.js ni Prisma, así que se testea con Vitest sin infraestructura.
- **repository.ts**: único punto de acceso a la base de datos.
- **schemas.ts**: contratos Zod compartidos por cliente y servidor.

Las features no se importan entre sí; el código compartido va en `src/lib/`.

_Por qué features y no capas globales_ (`/services`, `/repositories`…): todo lo de una funcionalidad vive junto, los cambios quedan localizados y una feature se puede entender, testear o eliminar como unidad.

## Consecuencias

**Positivas**

- Tipos de punta a punta: un cambio en `schema.prisma` o en un esquema Zod se propaga y TypeScript señala lo que hay que ajustar.
- Las reglas de negocio quedan aisladas y son fáciles de testear.
- ESLint hace cumplir automáticamente dos reglas de arquitectura: solo los repositories importan `@/lib/db`, y las features no se importan entre sí.
- Entorno local reproducible: `pnpm install`, `pnpm db:up`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`.

**Negativas / a vigilar**

- Más archivos por feature que un enfoque "todo en la página". Para features triviales puede parecer ceremonia; se acepta a cambio de consistencia.
- Versiones muy recientes (Next 16, Prisma 7, Tailwind 4, ESLint 10) cambiaron convenciones respecto a la documentación y tutoriales antiguos. `CLAUDE.md` y `AGENTS.md` documentan las diferencias.
- Si un caso de uso necesita datos de varias features, habrá que decidir explícitamente dónde vive esa orquestación (nuevo ADR).

**Pendiente (fuera de este ADR)**

- Autenticación y autorización.
- Estrategia de despliegue y base de datos de producción.
- CI (GitHub Actions) ejecutando typecheck, lint, tests y E2E.
