# ADR 0006: Pago único por adelantado y cancelación de membresías

- **Estado:** Aceptado. Reemplaza la parte de "Pagos" del ADR 0005 (saldos y cuotas).
- **Fecha:** 2026-12-05

## Contexto

El ADR 0005 permitía pagar una membresía en cuotas: había saldo pendiente, se podían registrar cobros después de asignarla y el dueño podía anular pagos sueltos. El cliente aclaró que **no habrá pagos parciales**: cada plan se paga completo y por adelantado.

## Decisión

- **Un solo pago por membresía**, por su precio completo (el del plan, o con descuento), registrado al asignarla, con su método. La base lo garantiza con un índice único (`Payment.membershipId`). Si el precio es 0 (cortesía), no hay pago.
- **No hay saldos.** Se quitaron el saldo, el cobro de cuotas, la vista "With balance" de `/memberships` y la sección de saldos pendientes de `/reports`.
- **Correcciones: se cancela la membresía.** Si un cobro se registró mal (método o monto), el dueño cancela la membresía indicando el motivo (`cancelledAt`, `cancelReason`, `cancelledById`). La membresía no se borra: queda en el historial como "Cancelled" y su pago queda anulado (recibo "VOID"), ambos en la misma transacción. Después se asigna de nuevo con los datos correctos.
- **Una membresía cancelada no cuenta** para solapamientos (se puede reasignar en las mismas fechas), el inicio sugerido de renovación, el check-in, las membresías vigentes, los avisos de vencimiento, los ingresos ni las membresías vendidas. Sí aparece en la ficha, en la vista "Cancelled" de `/memberships` y en las exportaciones (marcada).
- **Permisos:** registrar el pago es parte de `memberships:assign` (dueño y recepción); cancelar es `memberships:cancel` (solo el dueño). Se eliminaron `payments:record` y `payments:void`.
- La feature `payments` queda **de solo lectura**: historial de pagos de cada miembro y recibos. El pago se escribe y se anula desde el repository de `memberships`, porque es parte de asignar y de cancelar.

## Migración

`single_upfront_payment` agrega los campos de cancelación y el índice único. Como el modelo anterior permitía cuotas, si una membresía tuviera varios pagos se **consolidan** en el primero (con la suma de los no anulados) antes de crear el índice, sin perder montos. Ese modelo nunca llegó a producción. Las membresías que quedaron con saldo en bases de prueba no se completan automáticamente: el seed y los E2E se rehicieron con el modelo nuevo.

## Consecuencias

- Asignar es una sola acción que deja la membresía pagada y con recibo.
- Para corregir un error hay que cancelar y reasignar (dos pasos), pero queda constancia de qué pasó y quién lo hizo.
