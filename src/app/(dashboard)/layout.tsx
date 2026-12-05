// (dashboard) es un "route group": los paréntesis agrupan rutas que comparten
// este layout sin agregar un segmento a la URL (/members, no /dashboard/members).
import Link from "next/link";
import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import { SidebarNav, SidebarNavLinks } from "@/components/layout/sidebar-nav";

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    // Celular: menú arriba en una fila. Desde md (768px): barra lateral.
    <div className="flex min-h-svh flex-col md:flex-row">
      <aside className="shrink-0 border-b bg-sidebar p-3 text-sidebar-foreground md:w-56 md:border-r md:border-b-0 md:p-4">
        <Link href="/" className="mb-3 flex rounded-md px-2 py-1 md:mb-6">
          <Logo />
        </Link>
        {/* El enlace activo depende de la URL: mientras se resuelve se
            muestran los mismos enlaces sin resaltar (sin salto visual). */}
        <Suspense fallback={<SidebarNavLinks pathname={null} />}>
          <SidebarNav />
        </Suspense>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
