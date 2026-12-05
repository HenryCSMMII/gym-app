import { z } from "zod";

import { isIsoDate } from "@/lib/dates";
import { dollarsToCentsSchema } from "@/lib/money";

/**
 * CAPA: schemas. Contratos de datos de la feature memberships.
 */

export const memberIdSchema = z.cuid({ message: "Invalid member id" });

/** Formulario para asignar (o renovar) un plan a un miembro. */
export const membershipFormSchema = z
  .object({
    planId: z.cuid({ message: "Choose a plan" }),
    startDate: z
      .string()
      .trim()
      .refine(isIsoDate, { message: "Enter a valid start date" }),
    pricePaid: dollarsToCentsSchema(),
  })
  .transform(({ pricePaid, ...rest }) => ({
    ...rest,
    pricePaidCents: pricePaid,
  }));

export type MembershipFormField = keyof z.input<typeof membershipFormSchema>;

/** { planId, startDate: "YYYY-MM-DD", pricePaidCents } */
export type MembershipInput = z.output<typeof membershipFormSchema>;

// ── Parámetros de la lista /memberships ────────────────────────────────────
// ?view= &q= &page= &plan=<id>&plan=<id> &startFrom= &startTo= &endFrom= &endTo=
// &minPaid= &maxPaid= (dólares) &sort= &dir=

export const MEMBERSHIPS_PAGE_SIZE = 15;

export const membershipViews = [
  "all",
  "active",
  "upcoming",
  "expired",
] as const;
export type MembershipView = (typeof membershipViews)[number];

/** Columnas por las que se puede ordenar. */
export const membershipSortFields = [
  "member",
  "plan",
  "start",
  "end",
  "paid",
] as const;
export type MembershipSortField = (typeof membershipSortFields)[number];
export type SortDirection = "asc" | "desc";

/** Un parámetro repetible (?plan=a&plan=b) siempre como array. */
const toArray = (value: unknown) =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

/** Fecha opcional: si no es "YYYY-MM-DD" válida, se ignora. */
const optionalIsoDate = z
  .string()
  .refine(isIsoDate)
  .optional()
  .catch(undefined);

/** Monto opcional en dólares (≥ 0): si no es un número válido, se ignora. */
const optionalDollars = z.coerce
  .number()
  .min(0)
  .max(1_000_000)
  .optional()
  .catch(undefined);

/**
 * Los parámetros vienen de la URL: cualquier valor inválido cae a su valor
 * por defecto (o se ignora) en vez de romper la página.
 */
export const membershipsQuerySchema = z.object({
  view: z.enum(membershipViews).catch("all"),
  /** Búsqueda por miembro (nombre o email). */
  q: z.string().trim().max(100).catch(""),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  plan: z.preprocess(toArray, z.array(z.cuid()).max(50)).catch([]),
  startFrom: optionalIsoDate,
  startTo: optionalIsoDate,
  endFrom: optionalIsoDate,
  endTo: optionalIsoDate,
  minPaid: optionalDollars,
  maxPaid: optionalDollars,
  sort: z.enum(membershipSortFields).optional().catch(undefined),
  dir: z.enum(["asc", "desc"]).catch("asc"),
});

export type MembershipsQuery = z.output<typeof membershipsQuerySchema>;

/** Convierte URLSearchParams (o el objeto de searchParams de Next) al esquema. */
export function parseMembershipsQuery(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
): MembershipsQuery {
  if (params instanceof URLSearchParams) {
    const record: Record<string, string | string[]> = {};
    for (const key of new Set(params.keys())) {
      const values = params.getAll(key);
      record[key] = values.length > 1 ? values : values[0];
    }
    return membershipsQuerySchema.parse(record);
  }
  return membershipsQuerySchema.parse(params);
}

/** ¿Hay algún filtro de columna activo (aparte de la vista y la búsqueda)? */
export function hasColumnFilters(query: MembershipsQuery): boolean {
  return (
    query.plan.length > 0 ||
    [
      query.startFrom,
      query.startTo,
      query.endFrom,
      query.endTo,
      query.minPaid,
      query.maxPaid,
    ].some((value) => value !== undefined)
  );
}
