import { z } from "zod";

/**
 * CAPA: schemas. Contratos de datos de la feature members: formularios y
 * parámetros de URL (búsqueda, filtro, página).
 */

export const memberIdSchema = z.cuid({ message: "Invalid member id" });

const name = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(50, `${label} must be 50 characters or less`);

export const memberFormSchema = z.object({
  firstName: name("First name"),
  lastName: name("Last name"),
  // Se guarda en minúsculas: "Ana@Mail.com" y "ana@mail.com" son el mismo email.
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Email is too long")
    .pipe(z.email("Enter a valid email address")),
  // Opcional: vacío → null.
  phone: z
    .string()
    .trim()
    .default("")
    .refine((value) => value === "" || /^\+?[\d\s()-]{6,20}$/.test(value), {
      message: "Enter a valid phone number",
    })
    .transform((value) => (value === "" ? null : value)),
});

export type MemberFormField = keyof z.input<typeof memberFormSchema>;

/** Datos de un miembro ya validados. */
export type MemberInput = z.output<typeof memberFormSchema>;

// ── Parámetros de la lista (?q=&status=&page=) ────────────────────────────

export const MEMBERS_PAGE_SIZE = 10;

export const memberStatusFilters = ["all", "active", "inactive"] as const;
export type MemberStatusFilter = (typeof memberStatusFilters)[number];

/**
 * Los searchParams vienen del usuario (la URL): cualquier valor inválido se
 * reemplaza por el valor por defecto con `.catch()` en vez de romper la página.
 */
export const membersQuerySchema = z.object({
  q: z.string().trim().max(100).catch(""),
  status: z.enum(memberStatusFilters).catch("all"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

export type MembersQuery = z.output<typeof membersQuerySchema>;
