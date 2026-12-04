import { z } from "zod";

/**
 * Variables de entorno validadas con Zod.
 *
 * Se importa desde next.config.ts, así que si falta una variable o tiene un
 * formato inválido, `pnpm dev` / `pnpm build` fallan al arrancar con un mensaje
 * claro, en lugar de romper más tarde en tiempo de ejecución.
 *
 * Usa siempre `env.X` en vez de `process.env.X`: está tipado y garantizado.
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "❌ Variables de entorno inválidas:\n" + z.prettifyError(parsed.error),
  );
  throw new Error("Variables de entorno inválidas. Revisa tu archivo .env.");
}

export const env = parsed.data;
