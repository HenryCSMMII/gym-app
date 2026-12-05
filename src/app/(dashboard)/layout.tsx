// (dashboard) es un "route group": los paréntesis agrupan rutas que comparten
// este layout sin agregar un segmento a la URL (/members, no /dashboard/members).
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { SidebarNav } from "@/components/layout/sidebar-nav";

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh">
      <aside className="w-56 shrink-0 border-r bg-sidebar p-4 text-sidebar-foreground">
        <Link href="/" className="mb-6 flex rounded-md px-2 py-1">
          <Logo />
        </Link>
        <SidebarNav />
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
