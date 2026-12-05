import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";

import { SidebarNav } from "./sidebar-nav";

/**
 * Menú según el rol: el dueño ve además "Users" y "Activity". Lee la
 * sesión: va dentro de <Suspense fallback={<SidebarNavLinks pathname={null} />}>.
 */
export async function UserSidebarNav() {
  const user = await getCurrentUser();
  return (
    <SidebarNav
      showUsers={can(user.role, "users:manage")}
      showActivity={can(user.role, "audit:view")}
    />
  );
}
