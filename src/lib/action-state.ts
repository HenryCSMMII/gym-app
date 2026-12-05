/**
 * Tipos compartidos por las Server Actions y los componentes que las usan.
 * (Viven aquí y no en actions.ts porque un archivo "use server" solo puede
 * exportar funciones async.)
 */
import { z } from "zod";

/** Estado de un formulario manejado con useActionState. */
export type FormState<Field extends string = string> = {
  status: "idle" | "success" | "error";
  /** Mensaje general (toast o aviso sobre el formulario). */
  message?: string;
  /** Errores por campo, para mostrarlos junto a cada input. */
  fieldErrors?: Partial<Record<Field, string[]>>;
  /**
   * Valores enviados. React resetea el formulario tras cada envío, así que
   * los devolvemos para no perder lo escrito cuando hay errores.
   */
  values?: Partial<Record<Field, string>>;
};

/**
 * Errores de Zod agrupados por campo del formulario.
 *
 * Los errores llevan el nombre del campo de ENTRADA (p. ej. "price"), aunque
 * el esquema lo transforme después (a "priceCents"). Zod los tipa según la
 * salida, así que aquí los tipamos explícitamente con los campos del form.
 */
export function fieldErrorsOf<Field extends string>(
  error: z.ZodError,
): Partial<Record<Field, string[]>> {
  return z.flattenError(error).fieldErrors as Partial<Record<Field, string[]>>;
}

/** Resultado de una acción sin formulario (activar, borrar...). */
export type ActionResult = { ok: boolean; message: string };

/** Convierte FormData en un objeto de strings (ignora archivos). */
export function formDataToObject(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$ACTION")) {
      values[key] = value;
    }
  }
  return values;
}
