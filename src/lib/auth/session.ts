/**
 * Capa de acceso a la sesión (DAL). Todo lo que necesite saber "quién está
 * usando la app" pasa por aquí: páginas (Server Components) y Server Actions.
 * Ver node_modules/next/dist/docs/app/guides/authentication.md.
 *
 * Leer la sesión depende de la petición (cookies): con Cache Components, los
 * componentes que llamen a estas funciones deben estar dentro de <Suspense>.
 */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { can, type Permission, type Role, toRole } from "./permissions";
import { auth } from "./server";

/** Usuario actual con solo los datos que la app necesita (nunca la sesión cruda). */
export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

// cache(): varias lecturas en el mismo render consultan la base una sola vez.
const readCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.banned) return null;
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: toRole(session.user.role),
  };
});

/** Usuario actual, o redirección al login si no hay sesión válida. Para páginas. */
export async function getCurrentUser(): Promise<CurrentUser> {
  const user = await readCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Usuario actual o null, sin redirigir. Para Server Actions. */
export async function findCurrentUser(): Promise<CurrentUser | null> {
  return readCurrentUser();
}

/** ¿El usuario actual tiene este permiso? Para decidir qué mostrar. */
export async function currentUserCan(permission: Permission): Promise<boolean> {
  const user = await getCurrentUser();
  return can(user.role, permission);
}

export const NOT_SIGNED_IN_MESSAGE = "Your session has expired. Sign in again.";
export const FORBIDDEN_MESSAGE = "You don't have permission to do this.";

/**
 * Autoriza una Server Action: la primera línea de cada action. Devuelve el
 * usuario si tiene el permiso, o el mensaje de error a mostrar si no.
 */
export async function authorize(
  permission: Permission,
): Promise<{ ok: true; user: CurrentUser } | { ok: false; message: string }> {
  const user = await readCurrentUser();
  if (!user) return { ok: false, message: NOT_SIGNED_IN_MESSAGE };
  if (!can(user.role, permission)) {
    return { ok: false, message: FORBIDDEN_MESSAGE };
  }
  return { ok: true, user };
}
