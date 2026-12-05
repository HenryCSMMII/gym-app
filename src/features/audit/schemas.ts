import { z } from "zod";

import { AUDIT_ENTITY_TYPES } from "@/lib/audit";
import { isIsoDate } from "@/lib/dates";

/**
 * CAPA: schemas. Parámetros de /audit (?user=&type=&member=&from=&to=&page=)
 * y de la ficha del miembro.
 */

export const AUDIT_PAGE_SIZE = 25;

/** Registros que se muestran en la ficha de un miembro (el resto, en /audit). */
export const MEMBER_HISTORY_LIMIT = 10;

export const memberIdSchema = z.cuid({ message: "Invalid member id" });

/** Ids que genera Better Auth: letras, números, guiones. */
const userIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

const isoDateSchema = z.string().refine(isIsoDate);

/**
 * Los searchParams vienen del usuario (la URL): un valor inválido se ignora
 * con `.catch()` en vez de romper la página. Si "desde" es posterior a
 * "hasta", se intercambian.
 */
export const auditQuerySchema = z
  .object({
    user: userIdSchema.optional().catch(undefined),
    type: z.enum(AUDIT_ENTITY_TYPES).optional().catch(undefined),
    member: memberIdSchema.optional().catch(undefined),
    from: isoDateSchema.optional().catch(undefined),
    to: isoDateSchema.optional().catch(undefined),
    page: z.coerce.number().int().min(1).max(10_000).catch(1),
  })
  .transform((query) =>
    query.from && query.to && query.from > query.to
      ? { ...query, from: query.to, to: query.from }
      : query,
  );

export type AuditQuery = z.output<typeof auditQuerySchema>;
