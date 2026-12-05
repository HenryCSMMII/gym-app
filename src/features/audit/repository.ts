/**
 * CAPA: repository. Lectura de la auditoría. Solo lee: las filas las
 * escriben los repositories de cada feature, en la misma transacción que el
 * cambio (ver src/lib/audit.ts). La tabla no admite UPDATE ni DELETE.
 */
import type { Prisma } from "@/generated/prisma/client";
import type { AuditDetails, AuditEntityType } from "@/lib/audit";
import { db } from "@/lib/db";

const auditSelect = {
  id: true,
  createdAt: true,
  action: true,
  entityType: true,
  entityId: true,
  entityLabel: true,
  memberId: true,
  details: true,
  actor: { select: { name: true } },
} satisfies Prisma.AuditLogSelect;

type AuditRow = Prisma.AuditLogGetPayload<{ select: typeof auditSelect }>;

/** Un registro de auditoría tal como lo muestra la app. */
export type AuditEntry = {
  id: string;
  createdAt: Date;
  /** Nombre de quien hizo el cambio; `null` si fue un script. */
  actorName: string | null;
  /** Una de AUDIT_ACTIONS (texto: registros de versiones futuras se muestran tal cual). */
  action: string;
  entityType: string;
  entityId: string;
  entityLabel: string;
  memberId: string | null;
  details: AuditDetails | null;
};

function toEntry({ actor, details, ...row }: AuditRow): AuditEntry {
  return {
    ...row,
    actorName: actor?.name ?? null,
    // Lo escribe la app con la forma de AuditDetails (src/lib/audit.ts).
    details: (details as AuditDetails | null) ?? null,
  };
}

export type AuditFilters = {
  actorId?: string;
  entityType?: AuditEntityType;
  memberId?: string;
  /** Tipos que no se incluyen (p. ej. check-ins en la ficha del miembro). */
  excludeEntityTypes?: AuditEntityType[];
  /** Instantes [from, to). */
  from?: Date;
  to?: Date;
};

function whereFor(filters: AuditFilters): Prisma.AuditLogWhereInput {
  return {
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(filters.memberId ? { memberId: filters.memberId } : {}),
    ...(filters.entityType
      ? { entityType: filters.entityType }
      : filters.excludeEntityTypes?.length
        ? { entityType: { notIn: filters.excludeEntityTypes } }
        : {}),
    ...(filters.from || filters.to
      ? {
          createdAt: {
            ...(filters.from ? { gte: filters.from } : {}),
            ...(filters.to ? { lt: filters.to } : {}),
          },
        }
      : {}),
  };
}

/** Lo más reciente primero. */
export async function findAuditEntries(
  filters: AuditFilters,
  page: { skip: number; take: number },
): Promise<{ entries: AuditEntry[]; total: number }> {
  const where = whereFor(filters);
  // Promise.all y no db.$transaction([...]): Next rechaza el id aleatorio de
  // la transacción durante el prerender (ver CLAUDE.md).
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      select: auditSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: page.skip,
      take: page.take,
    }),
    db.auditLog.count({ where }),
  ]);
  return { entries: rows.map(toEntry), total };
}

export type AuditActorOption = { id: string; name: string };

/** Usuarios de la app, para filtrar por quién hizo el cambio. */
export function findAuditActorOptions(): Promise<AuditActorOption[]> {
  return db.user.findMany({
    select: { id: true, name: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
}
