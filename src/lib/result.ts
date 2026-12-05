/**
 * Resultado explícito de una operación de negocio (services).
 *
 * En lugar de lanzar excepciones para errores esperados (email repetido,
 * registro no encontrado...), los services devuelven `ok(data)` o
 * `err("CODIGO")`. TypeScript obliga a quien llama a manejar ambos casos.
 * Las excepciones quedan para fallos inesperados (base caída, bugs).
 */
export type Result<T, E extends string> =
  { ok: true; data: T } | { ok: false; error: E };

export function ok<T>(data: T): { ok: true; data: T } {
  return { ok: true, data };
}

export function err<E extends string>(error: E): { ok: false; error: E } {
  return { ok: false, error };
}
