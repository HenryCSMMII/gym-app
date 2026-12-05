-- Activa Row Level Security (RLS) en todas las tablas, SIN políticas.
--
-- Por qué: Supabase expone automáticamente las tablas del esquema "public" a
-- través de su API REST (Data API), usando claves públicas. La app no usa
-- esa API (habla con la base solo mediante Prisma), así que la cerramos: con
-- RLS activo y sin políticas, esa API no puede leer ni escribir nada.
--
-- No afecta a la app: Prisma se conecta con el usuario dueño de las tablas
-- (el que corre las migraciones), y en PostgreSQL el dueño ignora RLS
-- (no se usa FORCE ROW LEVEL SECURITY). En local (Docker) tampoco cambia nada.
--
-- Tabla nueva → agregar su ALTER TABLE en la misma migración que la crea.
-- Ver docs/adr/0004-despliegue-por-cliente-supabase.md.

ALTER TABLE "Member" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Plan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Membership" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Account" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Verification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RateLimit" ENABLE ROW LEVEL SECURITY;
-- Historial de migraciones de Prisma. Puede no existir (p. ej. en la base
-- temporal "shadow" que usa `prisma migrate dev`).
DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
  END IF;
END
$$;
