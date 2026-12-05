import { z } from "zod";

import { isIsoDate } from "@/lib/dates";

/**
 * CAPA: schemas. Contratos de datos de la feature reports.
 */

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** ?month=YYYY-MM de /reports. Inválido u omitido → mes actual (lo decide el service). */
export const reportQuerySchema = z.object({
  month: z.string().regex(MONTH).optional().catch(undefined),
});

export type ReportQuery = z.output<typeof reportQuerySchema>;

export const EXPORT_DATASETS = [
  "members",
  "memberships",
  "payments",
  "checkins",
] as const;
export type ExportDataset = (typeof EXPORT_DATASETS)[number];

/** Parámetros de /api/export/[dataset]?from=YYYY-MM-DD&to=YYYY-MM-DD (días del gimnasio, inclusive). */
export const exportParamsSchema = z
  .object({
    dataset: z.enum(EXPORT_DATASETS),
    from: z.string().refine(isIsoDate).optional(),
    to: z.string().refine(isIsoDate).optional(),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    message: "from must be on or before to",
  });

export type ExportParams = z.output<typeof exportParamsSchema>;
