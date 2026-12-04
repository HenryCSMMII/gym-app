/**
 * CAPA: schemas (contratos de datos de la feature)
 *
 * Responsabilidad:
 * - Definir con Zod la forma y las reglas de validación de toda entrada que
 *   llega desde fuera (formularios, parámetros de URL, ids).
 * - Exportar los tipos TypeScript derivados con `z.infer`, para que actions,
 *   service y componentes compartan una única fuente de verdad.
 *
 * Reglas:
 * - Sin efectos secundarios: nada de base de datos, red ni Next.js.
 * - Puede importarse desde componentes de cliente (validación en el navegador)
 *   y desde el servidor (validación definitiva en las actions).
 *
 * Ejemplo de lo que irá aquí (aún no implementado):
 *
 *   export const createMemberSchema = z.object({
 *     firstName: z.string().trim().min(1),
 *     lastName: z.string().trim().min(1),
 *     email: z.email(),
 *     phone: z.string().trim().optional(),
 *   });
 *   export type CreateMemberInput = z.infer<typeof createMemberSchema>;
 */

export {};
