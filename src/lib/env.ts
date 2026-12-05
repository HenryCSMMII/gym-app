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
  // Conexión directa SOLO para migraciones (la usa prisma7.config.ts). En
  // producción con Supabase, DATABASE_URL es el pooler. Opcional en local.
  DIRECT_URL: z.url({ protocol: /^postgres(ql)?$/ }).optional(),
  // Zona horaria del gimnasio (IANA, p. ej. "America/New_York"). Se usa para
  // mostrar en qué día ocurrió algo (alta de un miembro). El servidor puede
  // correr en otra zona (en la nube suele ser UTC).
  APP_TIME_ZONE: z
    .string()
    .default("UTC")
    .refine(isValidTimeZone, { message: "Unknown IANA time zone" }),
  // Nombre del gimnasio (encabezado de los recibos). Uno por instalación.
  GYM_NAME: z.string().trim().min(1).max(100).default("Gym App"),
  // Clave para firmar las cookies de sesión. Única por instalación y secreta.
  // Generar con: openssl rand -base64 32
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "Must be at least 32 characters (openssl rand -base64 32)"),
  // Dirección pública de la app (p. ej. https://gimnasio-x.tuapp.com).
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
});

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "❌ Variables de entorno inválidas:\n" + z.prettifyError(parsed.error),
  );
  throw new Error("Variables de entorno inválidas. Revisa tu archivo .env.");
}

export const env = parsed.data;
