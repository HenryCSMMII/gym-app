# ADR 0005: Pagos con saldo y recibos, asistencia y reportes

- **Estado:** Aceptado. La parte de **Pagos** (saldos, cuotas y anulación de pagos sueltos) fue reemplazada por el [ADR 0006](0006-pago-unico-por-adelantado.md): ahora se paga completo y por adelantado, y los errores se corrigen cancelando la membresía.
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

### Asistencia (check-in)

- Tabla `CheckIn` (miembro, instante, quién la registró). Página `/check-in` para recepción: busca por nombre o email y registra con un clic. La ficha del miembro muestra sus visitas y el dashboard, las entradas de hoy.
- **Solo entra quien está ACTIVO y tiene una membresía vigente hoy** (decisión del cliente: se bloquea, no se deja pasar con advertencia). La pantalla ofrece el enlace a la ficha para renovar.
- **Una entrada por miembro y por día**, con el día en `APP_TIME_ZONE`: un segundo intento informa la hora de la primera. Si la membresía vence en 7 días o menos, el mensaje recuerda renovar.
- "Vigente hoy" se consulta en el repository de `checkins` (no importa `memberships`).
- **Permiso:** `checkins:record` (dueño y recepción).

### Reportes y exportación

- Página `/reports`, una por mes (`?month=YYYY-MM`, sin meses futuros): cobrado (total y por método, con los anulados aparte), miembros nuevos, membresías vendidas y renovaciones (el miembro ya tenía una anterior), visitas (total, promedio por día transcurrido y por día de la semana) y saldos pendientes de cualquier mes.
- **Exportación CSV** en `/api/export/{members|memberships|payments|checkins}?from=&to=` (días del gimnasio, inclusive). Es un route handler: valida la sesión y el permiso (401/403, no redirige) y los parámetros (400). Por eso `src/proxy.ts` ya no intercepta `/api/*`. Las respuestas llevan `Cache-Control: private, no-store` porque incluyen datos personales.
- `src/lib/csv.ts`: BOM UTF-8 (acentos en Excel), CRLF, escape RFC 4180 y **protección contra inyección de fórmulas** (un texto que empieza con `= + - @` se antepone con `'`). Los montos van como `35.00`.
- Decisiones del cliente: CSV en vez de `.xlsx` (sin dependencias) y reportes visibles para **dueño y recepción** (`reports:view`), incluidos los ingresos del dashboard. Si eso cambia, basta con quitar el permiso a `staff`.
- `reports` es una feature de solo lectura cuyo repository consulta varias tablas (precedente: ADR 0002).

### Organización

`payments`, `checkins` y `reports` son features propias. La membresía escribe su pago inicial desde su repository (es parte del caso de uso "asignar"), y la ficha del miembro compone los paneles de `memberships`, `payments` y `checkins` (regla 2 de `CLAUDE.md`). La lista de métodos de pago es compartida (`src/lib/payment-methods.ts`).
