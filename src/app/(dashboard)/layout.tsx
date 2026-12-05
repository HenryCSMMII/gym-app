// (dashboard) es un "route group": los paréntesis agrupan rutas que comparten
// este layout sin agregar un segmento a la URL (/members, no /dashboard/members).
import Link from "next/link";
import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import { SidebarNavLinks } from "@/components/layout/sidebar-nav";
import { UserMenu, UserMenuSkeleton } from "@/components/layout/user-menu";
import { UserSidebarNav } from "@/components/layout/user-sidebar-nav";

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    // Celular: menú arriba en una fila. Desde md (768px): barra lateral.
    <div className="flex min-h-svh flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col border-b bg-sidebar p-3 text-sidebar-foreground md:sticky md:top-0 md:h-svh md:w-56 md:border-r md:border-b-0 md:p-4 print:hidden">
        <Link href="/" className="mb-3 flex rounded-md px-2 py-1 md:mb-6">
          <Logo />
        </Link>
        {/* El enlace activo depende de la URL: mientras se resuelve se
            muestran los mismos enlaces sin resaltar (sin salto visual). */}
        <Suspense fallback={<SidebarNavLinks pathname={null} />}>
          <UserSidebarNav />
        </Suspense>
        {/* Usuario conectado: lee la sesión (y redirige al login si no hay). */}
        <div className="mt-4 md:mt-auto">
          <Suspense fallback={<UserMenuSkeleton />}>
            <UserMenu />
          </Suspense>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8 print:p-0">{children}</main>
    </div>
  );
}
