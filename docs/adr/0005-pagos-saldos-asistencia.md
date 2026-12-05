# ADR 0005: Pagos con saldo y recibos, asistencia y reportes

- **Estado:** Aceptado
- **Fecha:** 2026-12-05

## Contexto

Hasta ahora cada membresía guardaba solo "lo pagado" (`pricePaidCents`): no se sabía cómo se pagó, no había recibos, no se podía pagar en cuotas ni ver quién debe, no se registraban las entradas al gimnasio y los datos no se podían sacar de la app.

## Decisión

### Pagos

- `Membership.pricePaidCents` pasa a ser el **precio acordado** y se renombra a `priceCents` (con `RENAME COLUMN`, sin perder datos). Lo cobrado vive en una tabla nueva, `Payment`: monto, método (`CASH | CARD | TRANSFER | OTHER`), fecha, nota, quién lo registró y un **número de recibo** correlativo (`receiptNumber`, autoincremental).
- **Saldo = precio − pagos no anulados.** Se calcula y no se guarda, para que no se desincronice. La vista "With balance" de `/memberships` lo calcula en SQL (`findIdsWithBalance`), porque Prisma no filtra por la suma de una relación.
- Al asignar una membresía se cobra todo, una parte o nada. La membresía y su primer pago se crean en una sola escritura (creación anidada de Prisma). Después se cobra el resto desde la ficha del miembro, nunca más que el saldo.
- **Los pagos no se borran.** El dueño los anula (`voidedAt`, `voidReason`, `voidedById`): dejan de contar para el saldo y su recibo queda marcado "VOID".
- **Ingresos** del dashboard y de los reportes = **lo cobrado** en el período (pagos no anulados por `paidAt`), no lo vendido.
- **Recibo:** una página imprimible (`/payments/[id]/receipt`). Al imprimir se ocultan el menú y los botones (`print:hidden`), y el navegador puede guardarla como PDF, sin librerías. El encabezado usa `GYM_NAME`.
- **Migración de datos:** a cada membresía existente se le creó un pago por su precio (método `OTHER`, en su fecha de venta, sin usuario), así el historial queda saldado. Por eso `recordedById` admite nulo.
- **Permisos:** `payments:record` (dueño y recepción) y `payments:void` (solo el dueño).
- **Riesgo aceptado:** dos cobros simultáneos sobre la misma membresía podrían pasarse del saldo (se valida y luego se inserta, sin bloqueo). Con una o dos personas en recepción es improbable; si pasa, el dueño anula uno.

### Organización

`payments` es una feature propia. La membresía escribe su pago inicial desde su repository (es parte del caso de uso "asignar"), y la ficha del miembro compone los paneles de `memberships` y `payments` (regla 2 de `CLAUDE.md`). La lista de métodos de pago es compartida (`src/lib/payment-methods.ts`).
