/**
 * CAPA: service (reglas de negocio)
 *
 * Responsabilidad:
 * - Implementar los casos de uso de la feature: "registrar miembro",
 *   "desactivar miembro", etc.
 * - Aplicar las reglas del negocio. Ej.: el email no puede repetirse; un
 *   miembro con membresía vigente no puede desactivarse sin cancelarla.
 * - Orquestar llamadas al repository de ESTA feature.
 *
 * Reglas:
 * - No importa Prisma ni `@/lib/db`: usa el repository.
 * - No importa código de otras features (p. ej. `@/features/plans`). Si algo
 *   debe compartirse, se mueve a `src/lib` y se discute antes.
 * - No sabe nada de HTTP, FormData, cookies ni Next.js: recibe datos ya
 *   validados y tipados. Así se puede testear con Vitest sin levantar nada.
 * - Señala errores de negocio de forma explícita (p. ej. un resultado
 *   `{ ok: false, error }` o errores de dominio), no con mensajes de Prisma.
 *
 * Ejemplo de lo que irá aquí (aún no implementado):
 *
 *   export async function registerMember(input: CreateMemberInput) {
 *     const existing = await membersRepository.findMemberByEmail(input.email);
 *     if (existing) return { ok: false, error: "EMAIL_TAKEN" } as const;
 *     const member = await membersRepository.createMember(input);
 *     return { ok: true, member } as const;
 *   }
 */

export {};
