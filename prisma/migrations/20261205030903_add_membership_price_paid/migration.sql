-- Precio pagado por cada membresía (snapshot del precio al comprar).
-- En 3 pasos para no fallar con membresías existentes:

-- 1. Agregar la columna, todavía opcional.
ALTER TABLE "Membership" ADD COLUMN "pricePaidCents" INTEGER;

-- 2. Rellenar las existentes con el precio actual de su plan
--    (mejor aproximación disponible: el precio real pagado no se guardaba).
UPDATE "Membership" AS m
SET "pricePaidCents" = p."priceCents"
FROM "Plan" AS p
WHERE p.id = m."planId";

-- 3. Hacerla obligatoria.
ALTER TABLE "Membership" ALTER COLUMN "pricePaidCents" SET NOT NULL;
