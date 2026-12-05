/**
 * Crea un usuario de la app. Se usa al instalar un gimnasio nuevo, para la
 * cuenta del dueño (después él crea al resto desde la app).
 *
 *   pnpm user:create                      # pregunta los datos
 *   pnpm user:create --email a@b.com --name "Ana" --role owner
 *
 * La contraseña siempre se pide por la terminal (o por la variable
 * USER_PASSWORD en scripts automáticos), nunca como argumento, para que no
 * quede guardada en el historial de comandos.
 *
 * Usa la base de DATABASE_URL (del .env o del entorno).
 */
import "dotenv/config";

import { stdin as input, stdout as output } from "node:process";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

import { z } from "zod";

import { ROLES } from "../src/lib/auth/permissions";
import { auth, MIN_PASSWORD_LENGTH } from "../src/lib/auth/server";

const inputSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  name: z.string().trim().min(1),
  role: z.enum(ROLES),
  password: z.string().min(MIN_PASSWORD_LENGTH, {
    error: `The password must have at least ${MIN_PASSWORD_LENGTH} characters.`,
  }),
});

async function main() {
  const { values: args } = parseArgs({
    options: {
      email: { type: "string" },
      name: { type: "string" },
      role: { type: "string", default: "owner" },
    },
  });

  const rl = createInterface({ input, output });
  const ask = async (question: string, current?: string) =>
    current ?? (await rl.question(question));

  try {
    const parsed = inputSchema.safeParse({
      email: await ask("Email: ", args.email),
      name: await ask("Name: ", args.name),
      role: args.role,
      password: await ask(
        `Password (min. ${MIN_PASSWORD_LENGTH} characters): `,
        process.env.USER_PASSWORD,
      ),
    });
    if (!parsed.success) {
      console.error(z.prettifyError(parsed.error));
      process.exitCode = 1;
      return;
    }

    // Sin sesión ni cabeceras: Better Auth lo trata como una llamada del
    // propio servidor (no exige permisos de administrador).
    const { user } = await auth.api.createUser({ body: parsed.data });
    console.log(`✔ Created ${user.role} ${user.email}`);
  } finally {
    rl.close();
  }
}

main().catch((error: unknown) => {
  console.error(
    "✖ Could not create the user:",
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
});
