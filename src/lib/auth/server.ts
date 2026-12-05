/**
 * Configuración del login (Better Auth). Ver docs/adr/0003-autenticacion-better-auth.md.
 *
 * - Email + contraseña; sin registro público: las cuentas las crea el dueño
 *   (o `pnpm user:create` para el primer dueño de una instalación).
 * - Sesiones guardadas en la base: cerrar sesión o desactivar a un usuario
 *   invalida su sesión de inmediato.
 * - Roles owner/staff con el plugin `admin`, que además protege sus propios
 *   endpoints (crear usuarios, desactivarlos...) por rol.
 *
 * Es, junto con los repositories, el único archivo que usa `@/lib/db`
 * (excepción declarada en eslint.config.mjs).
 *
 * No importar desde Client Components: usa `./client` para eso.
 */
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/admin/access";

import { db } from "@/lib/db";
import { env } from "@/lib/env";

import { MIN_PASSWORD_LENGTH } from "./password";

export { MIN_PASSWORD_LENGTH };

// Permisos de los endpoints de administración de Better Auth. Las reglas de
// la app (qué puede hacer cada rol en gym-app) están en ./permissions.ts.
const ac = createAccessControl(defaultStatements);
const accessRoles = {
  owner: ac.newRole({
    user: ["create", "list", "set-role", "ban", "set-password", "get"],
    session: ["list", "revoke"],
  }),
  staff: ac.newRole({ user: [], session: [] }),
};

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 días
    updateAge: 60 * 60 * 24, // se renueva si se usa una vez al día
  },
  // Límite de intentos (p. ej. 3 logins cada 10 s por IP). Activo solo en
  // producción; se guarda en la base para que valga con varias instancias.
  rateLimit: {
    enabled: env.NODE_ENV === "production",
    storage: "database",
  },
  plugins: [
    admin({
      ac,
      roles: accessRoles,
      defaultRole: "staff",
      adminRoles: ["owner"],
      bannedUserMessage: "This account has been deactivated.",
    }),
    // Permite que las Server Actions fijen las cookies de sesión. Debe ir el último.
    nextCookies(),
  ],
});
