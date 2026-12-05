/**
 * CAPA: service. Consultas de la auditoría (quién cambió qué y cuándo).
 * Solo lectura: nadie puede editar ni borrar registros. Ver
 * docs/adr/0007-auditoria.md.
 */
import { addDays, startOfDayInTimeZone } from "@/lib/dates";

import * as repository from "./repository";
import type { AuditActorOption, AuditEntry } from "./repository";
import {
  AUDIT_PAGE_SIZE,
  type AuditQuery,
  MEMBER_HISTORY_LIMIT,
} from "./schemas";

export type { AuditActorOption, AuditEntry };

export type AuditPage = {
  entries: AuditEntry[];
  total: number;
  page: number;
  pageCount: number;
  /** Usuarios, para el filtro "User". */
  actors: AuditActorOption[];
};

/**
 * Registros de /audit con los filtros de la URL. Las fechas son días del
 * gimnasio (`timeZone`), ambos inclusive.
 */
export async function listAuditEntries(
  query: AuditQuery,
  timeZone: string,
): Promise<AuditPage> {
  const [{ entries, total }, actors] = await Promise.all([
    repository.findAuditEntries(
      {
        actorId: query.user,
        entityType: query.type,
        memberId: query.member,
        from: query.from
          ? startOfDayInTimeZone(query.from, timeZone)
          : undefined,
        to: query.to
          ? startOfDayInTimeZone(addDays(query.to, 1), timeZone)
          : undefined,
      },
      { skip: (query.page - 1) * AUDIT_PAGE_SIZE, take: AUDIT_PAGE_SIZE },
    ),
    repository.findAuditActorOptions(),
  ]);
  return {
    entries,
    total,
    page: query.page,
    pageCount: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)),
    actors,
  };
}

/**
 * Últimos cambios de un miembro (sus datos y sus membresías) para su ficha.
 * Sin las entradas al gimnasio: ya tienen su propio panel ("Visits"), y
 * taparían los cambios. En /audit?member= se ven todas.
 */
export function getMemberHistory(
  memberId: string,
): Promise<{ entries: AuditEntry[]; total: number }> {
  return repository.findAuditEntries(
    { memberId, excludeEntityTypes: ["checkin"] },
    { skip: 0, take: MEMBER_HISTORY_LIMIT },
  );
}
