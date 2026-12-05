-- Un solo pago por membresía, completo y por adelantado; las correcciones se
-- hacen cancelando la membresía. Ver docs/adr/0006-pago-unico-por-adelantado.md.
-- Escrita a mano.

-- 1. Cancelación de membresías (no se borran: quedan en el historial).
ALTER TABLE "Membership" ADD COLUMN "cancelledAt" TIMESTAMP(3);
ALTER TABLE "Membership" ADD COLUMN "cancelReason" TEXT;
ALTER TABLE "Membership" ADD COLUMN "cancelledById" TEXT;

ALTER TABLE "Membership" ADD CONSTRAINT "Membership_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 2. Pagos en cuotas que pudieran existir (el modelo anterior lo permitía):
--    se consolidan en el primer pago de cada membresía (el de menor número
--    de recibo, priorizando los no anulados) con la suma de los no anulados,
--    y se eliminan los demás. Así no se pierde ningún monto cobrado.
WITH ranked AS (
    SELECT "id", "membershipId",
           ROW_NUMBER() OVER (
               PARTITION BY "membershipId"
               ORDER BY ("voidedAt" IS NOT NULL), "receiptNumber"
           ) AS rn
    FROM "Payment"
),
totals AS (
    SELECT "membershipId",
           COALESCE(SUM("amountCents") FILTER (WHERE "voidedAt" IS NULL), 0) AS total
    FROM "Payment"
    GROUP BY "membershipId"
    HAVING COUNT(*) > 1
)
UPDATE "Payment" p
SET "amountCents" = t.total,
    "note" = 'Installments merged into a single payment'
FROM ranked r
JOIN totals t ON t."membershipId" = r."membershipId"
WHERE p."id" = r."id" AND r.rn = 1;

DELETE FROM "Payment" p
USING (
    SELECT "id",
           ROW_NUMBER() OVER (
               PARTITION BY "membershipId"
               ORDER BY ("voidedAt" IS NOT NULL), "receiptNumber"
           ) AS rn
    FROM "Payment"
) r
WHERE p."id" = r."id" AND r.rn > 1;

-- 3. Una membresía, un pago.
DROP INDEX "Payment_membershipId_idx";
CREATE UNIQUE INDEX "Payment_membershipId_key" ON "Payment"("membershipId");
