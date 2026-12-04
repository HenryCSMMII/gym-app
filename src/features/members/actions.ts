"use server";

/**
 * CAPA: actions (Server Actions, la "puerta de entrada" desde la UI)
 *
 * Responsabilidad:
 * - Recibir la entrada del cliente (FormData u objetos) y validarla SIEMPRE con
 *   los esquemas Zod de ./schemas.ts. Toda Server Action es un endpoint POST
 *   público: cualquiera puede llamarla sin pasar por nuestra UI.
 * - (Cuando exista autenticación) verificar sesión y permisos aquí.
 * - Llamar al service con datos ya validados.
 * - Traducir el resultado a algo que la UI pueda mostrar (mensajes, errores
 *   por campo) y refrescar la caché de Next.js (revalidatePath / updateTag).
 *
 * Reglas:
 * - Sin reglas de negocio ni Prisma: eso vive en service y repository.
 * - Devolver solo lo que la UI necesita, nunca registros crudos de la base.
 * - "use server" hace que cada función exportada sea una Server Action: aquí
 *   solo se exportan funciones async.
 *
 * Ejemplo de lo que irá aquí (aún no implementado):
 *
 *   export async function createMemberAction(_prev: State, formData: FormData) {
 *     const parsed = createMemberSchema.safeParse(Object.fromEntries(formData));
 *     if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };
 *     const result = await registerMember(parsed.data);
 *     if (!result.ok) return { message: "Ese email ya está registrado" };
 *     revalidatePath("/members");
 *     return { message: "Miembro creado" };
 *   }
 */
