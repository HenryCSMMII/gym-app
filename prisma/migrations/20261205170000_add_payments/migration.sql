-- Pagos con método, recibo y saldo. Ver docs/adr/0005-pagos-saldos-asistencia.md.
-- Escrita a mano: se aplica sobre bases con datos reales.

-- 1. Lo que era "lo pagado" pasa a ser el precio acordado (sin perder datos).
ALTER TABLE "Membership" RENAME COLUMN "pricePaidCents" TO "priceCents";

-- 2. Tabla de pagos.
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'CARD', 'TRANSFER', 'OTHER');

CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "receiptNumber" SERIAL NOT NULL,
    "membershipId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "recordedById" TEXT,
    "voidedAt" TIMESTAMP(3),
    "voidReason" TEXT,
    "voidedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Payment_receiptNumber_key" ON "Payment"("receiptNumber");
CREATE INDEX "Payment_membershipId_idx" ON "Payment"("membershipId");
CREATE INDEX "Payment_paidAt_idx" ON "Payment"("paidAt");

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. Seguridad (Data API de Supabase): ver migración enable_row_level_security.
ALTER TABLE "Payment" ENABLE ROW LEVEL SECURITY;

-- 4. Historial: cada membresía existente se considera pagada completa, con un
--    pago por su precio en la fecha en que se vendió (método desconocido:
--    OTHER; sin usuario que lo registró). Así no aparecen saldos falsos.
--    Ids con forma de cuid ("c" + 24 caracteres), deterministas.
INSERT INTO "Payment" ("id", "membershipId", "amountCents", "method", "paidAt", "note", "createdAt")
SELECT
    'c' || substr(md5(m."id" || ':initial-payment'), 1, 24),
    m."id",
    m."priceCents",
    'OTHER',
    m."createdAt",
    'Recorded before payments were tracked',
    m."createdAt"
FROM "Membership" m
WHERE m."priceCents" > 0
ORDER BY m."createdAt", m."id";
