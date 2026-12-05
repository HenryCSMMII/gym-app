/**
 * Auditoría: contrato compartido para registrar cambios de datos.
 * Ver docs/adr/0007-auditoria.md.
 *
 * Cada repository que modifica datos escribe su registro en la MISMA
 * transacción que el cambio (o se guardan ambos o ninguno):
 *
 *   await db.$transaction(async (tx) => {
 *     const plan = await tx.plan.create(...);
 *     await tx.auditLog.create({ data: auditLogData({ ... }) });
 *   });
 *
 * Este módulo no accede a la base: solo define las acciones y arma los datos
 * de la fila. Lo usan los repositories de todas las features (escriben) y la
 * feature `audit` (lee y muestra).
 */
import type { Prisma } from "@/generated/prisma/client";

export const AUDIT_ENTITY_TYPES = [
  "member",
  "plan",
  "membership",
  "checkin",
  "user",
] as const;
export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[number];

/** Todo lo que se registra. El prefijo es el tipo de registro afectado. */
export const AUDIT_ACTIONS = [
  "member.created",
  "member.updated",
  "member.deactivated",
  "member.reactivated",
  "member.deleted",
  "plan.created",
  "plan.updated",
  "plan.activated",
  "plan.deactivated",
  "plan.deleted",
  "membership.assigned",
  "membership.cancelled",
  "checkin.recorded",
  "user.created",
  "user.role_changed",
  "user.deactivated",
  "user.reactivated",
  "user.password_reset",
] as const satisfies readonly `${AuditEntityType}.${string}`[];
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** Valores que se guardan en el detalle (fechas como "YYYY-MM-DD", dinero en centavos). */
export type AuditValue = string | number | boolean | null;

/** Campos que cambiaron al editar: { campo: { from, to } }. */
export type AuditChanges = Record<string, { from: AuditValue; to: AuditValue }>;

/**
 * Detalle de un registro. `values`: datos al crear, borrar o cancelar.
 * `changes`: lo que cambió al editar. Nunca contraseñas ni hashes.
 */
export type AuditDetails = {
  values?: Record<string, AuditValue>;
  changes?: AuditChanges;
};

export type AuditEntry = AuditDetails & {
  /** Usuario que hizo el cambio. `null`: un script de mantenimiento, sin sesión. */
  actorId: string | null;
  action: AuditAction;
  /** Id del registro afectado. */
  entityId: string;
  /** Nombre legible del registro en ese momento ("Ana García", "Monthly"). */
  entityLabel: string;
  /** Miembro afectado, para mostrar el registro en su ficha. */
  memberId?: string | null;
};

export function entityTypeOf(action: AuditAction): AuditEntityType {
  return action.slice(0, action.indexOf(".")) as AuditEntityType;
}

/**
 * Campos de `after` cuyo valor es distinto en `before`. Se comparan los
 * campos de `after`: pasa solo los que tiene sentido auditar.
 */
export function diffChanges<T extends Record<string, AuditValue>>(
  before: T,
  after: T,
): AuditChanges {
  const changes: AuditChanges = {};
  for (const key of Object.keys(after)) {
    if (before[key] !== after[key]) {
      changes[key] = { from: before[key] ?? null, to: after[key] };
    }
  }
  return changes;
}

export function hasChanges(changes: AuditChanges): boolean {
  return Object.keys(changes).length > 0;
}

/** Datos de la fila de AuditLog para `tx.auditLog.create({ data })`. */
export function auditLogData(
  entry: AuditEntry,
): Prisma.AuditLogUncheckedCreateInput {
  const details: AuditDetails = {};
  if (entry.values) details.values = entry.values;
  if (entry.changes) details.changes = entry.changes;
  return {
    actorId: entry.actorId,
    action: entry.action,
    entityType: entityTypeOf(entry.action),
    entityId: entry.entityId,
    entityLabel: entry.entityLabel,
    memberId: entry.memberId ?? null,
    details: Object.keys(details).length > 0 ? details : undefined,
  };
}
