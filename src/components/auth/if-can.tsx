import type { Permission } from "@/lib/auth/permissions";
import { currentUserCan } from "@/lib/auth/session";

/**
 * Muestra `children` solo si el usuario actual tiene el permiso. Es solo
 * presentación: la action correspondiente vuelve a comprobarlo.
 * Lee la sesión, así que va dentro de <Suspense fallback={null}>.
 */
export async function IfCan({
  permission,
  children,
}: {
  permission: Permission;
  children: React.ReactNode;
}) {
  return (await currentUserCan(permission)) ? children : null;
}
