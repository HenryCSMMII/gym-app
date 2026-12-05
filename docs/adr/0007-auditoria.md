# ADR 0007: Auditoría de cambios (quién hizo qué y cuándo)

- **Estado:** Aceptado
- **Fecha:** 2026-12-05

## Contexto

La auditoría de seguridad detectó que, salvo quién cobró un pago o canceló una membresía, no quedaba constancia de quién cambiaba los datos. No se podían investigar, por ejemplo, un descuento sospechoso, la edición de un miembro, un cambio de rol o un cambio de contraseña. El dueño necesita control interno sobre lo que hace recepción.

Decisiones del cliente:

- Se registran **solo los cambios de datos** (no los inicios de sesión ni las descargas CSV).
- Lo ve **solo el dueño**: página "Activity" (`/audit`) con filtros y el historial en la ficha de cada miembro.
- Los registros se guardan **para siempre** y nadie puede borrarlos ni editarlos.

## Decisión

### Qué se registra

Tabla `AuditLog`, una fila por cambio: fecha, quién lo hizo (`actorId`), la acción (`member.updated`, `membership.assigned`…), el registro afectado (tipo, id y un nombre legible guardado en ese momento), el miembro afectado si lo hay (`memberId`, para su ficha) y el detalle en JSON:

- Al crear, borrar o cancelar: los datos (`values`).
- Al editar: solo lo que cambió, con el valor anterior y el nuevo (`changes`). Guardar sin cambios no deja registro.
- Al asignar una membresía se guarda también el **precio de lista** del plan junto al cobrado, así que los descuentos quedan a la vista.
- **Nunca** contraseñas ni hashes: el cambio de contraseña se registra solo como hecho.

Las acciones están en `src/lib/audit.ts` (`AUDIT_ACTIONS`): miembros (alta, edición, desactivación, reactivación, borrado), planes (ídem), membresías (asignación con su pago, cancelación con anulación del pago), check-ins y usuarios (alta, cambio de rol, desactivación, reactivación, cambio de contraseña).

### Cómo se escribe: en la misma transacción que el cambio

Cada `repository.ts` que modifica datos escribe su fila de auditoría **dentro de la misma transacción** (`db.$transaction(async (tx) => …)`): o se guardan el cambio y su registro, o ninguno. No puede haber un cambio sin registro.

- Los services reciben `actorId` (la action lo toma de la sesión, `auth.user.id`) y lo pasan al repository. `null` significa un script de mantenimiento sin sesión (p. ej. `pnpm demo:members`); se muestra como "System".
- `src/lib/audit.ts` es compartido: define las acciones y arma los datos de la fila (`auditLogData`, `diffChanges`). **No accede a la base**, así que la regla "solo los repositories usan `@/lib/db`" se mantiene. Las features no se importan entre sí: cada repository escribe en `AuditLog` directamente, como ya hace con otras tablas.
- **Excepción:** el alta de un usuario la hace Better Auth por su cuenta (`auth.api.createUser`), así que su registro se escribe justo después, sin compartir transacción. Si esa segunda escritura fallara, el usuario existiría sin registro. Se acepta por lo poco frecuente.
- Dentro de esas transacciones, una consulta a la vez y **sin relaciones anidadas** en el `select`: Prisma 7 las pediría en paralelo sobre la conexión de la transacción, algo que `pg` desaconseja y dejará de admitir en pg@9.

### Inmutable

- Un **trigger** de PostgreSQL rechaza todo `UPDATE` o `DELETE` sobre `AuditLog`, venga de la app o de una consulta manual (migración `add_audit_log`). `TRUNCATE` no dispara triggers de fila: lo usan solo el seed y los E2E para vaciar bases locales.
- `actorId` tiene clave foránea con `onDelete: Restrict`: un usuario con historial no se puede borrar (de todos modos los usuarios se desactivan, no se borran).
- `memberId` **no** tiene clave foránea: borrar un miembro sin membresías sigue siendo posible y su historial (incluido el registro del borrado, con sus datos) sobrevive.
- RLS activo, como toda tabla (ADR 0004).

### Quién lo ve

Permiso `audit:view`, solo `owner`. La página `/audit` y el panel "Change history" de la ficha del miembro comprueban el permiso en el servidor. El panel de la ficha omite los check-ins (ya tienen su panel "Visits" y taparían los cambios); `/audit?member=<id>` los muestra todos.

## Alternativas descartadas

- **Registrar desde las actions o con un helper en `src/lib` que use `db`**: el registro quedaría fuera de la transacción del cambio, y habría que abrir otra excepción a la regla 1.
- **Triggers de PostgreSQL que registren cada cambio**: no saben qué usuario de la app hizo el cambio (la app se conecta siempre con el mismo usuario de base) y guardarían filas crudas difíciles de mostrar.
- **Una tabla de historial por entidad**: más tablas y migraciones por cada feature nueva, sin una vista única.

## Consecuencias

- Toda escritura nueva en un repository debe registrar su auditoría en la misma transacción, con una acción nueva en `AUDIT_ACTIONS` y su texto en `features/audit/components/audit-labels.ts` (un test comprueba que ninguna acción quede sin texto).
- La tabla crece con cada cambio y cada check-in. Para un gimnasio son pocas filas al año; hay índices por fecha, usuario, miembro y registro.
- Si en el futuro se quiere una retención limitada, el trigger deberá permitir el borrado de filas antiguas (por ejemplo, solo desde una función con fecha límite).
- **Limitación conocida:** los endpoints de administración de Better Auth (`/api/auth/admin/*`) siguen disponibles para el dueño y no pasan por los repositories, así que no se auditan. La app no los usa. Desactivarlos (`disabledPaths`) está pendiente (ver la auditoría de seguridad, punto B4).
