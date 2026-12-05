import { redirect } from "next/navigation";

import { findCurrentUser } from "@/lib/auth/session";

/**
 * En la página de login: si ya hay una sesión válida, manda al inicio.
 * Lee cookies, así que debe ir dentro de <Suspense>.
 */
export async function RedirectIfSignedIn() {
  const user = await findCurrentUser();
  if (user) redirect("/");
  return null;
}
