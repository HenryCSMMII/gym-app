/**
 * Proxy (antes "middleware" en Next < 16): corre antes de cada petición.
 *
 * Chequeo OPTIMISTA: si no hay cookie de sesión, manda al login sin cargar la
 * página. No valida la sesión contra la base (sería lento en cada petición):
 * la verificación real la hacen las páginas y las actions con
 * `@/lib/auth/session`. Una cookie falsa pasa este filtro, pero no aquella.
 */
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  // Todo excepto: el login, las rutas /api (validan la sesión ellas mismas y
  // responden 401 en vez de redirigir), los archivos de Next (_next) y los
  // estáticos (icono, imágenes...).
  matcher: ["/((?!login|api/|_next/|icon\\.svg|favicon\\.ico|.*\\.).*)"],
};
