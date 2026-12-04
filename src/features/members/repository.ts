/**
 * CAPA: repository (acceso a datos)
 *
 * Responsabilidad:
 * - Ser el ÚNICO lugar de la feature que habla con la base de datos vía Prisma
 *   (`import { db } from "@/lib/db"`). ESLint bloquea importar `@/lib/db` en
 *   cualquier otro archivo.
 * - Exponer funciones con nombres del dominio (findById, findByEmail, list,
 *   create, update...) que encapsulan las consultas.
 *
 * Reglas:
 * - Sin reglas de negocio: no decide si algo está permitido, solo lee/escribe.
 * - Devuelve objetos con solo los campos necesarios (usa `select`), no
 *   registros completos "por si acaso".
 * - Si mañana cambiamos Prisma por otra cosa, solo cambian los repositories.
 *
 * Ejemplo de lo que irá aquí (aún no implementado):
 *
 *   export function findMemberByEmail(email: string) {
 *     return db.member.findUnique({ where: { email } });
 *   }
 */

export {};
