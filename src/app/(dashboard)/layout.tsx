// (dashboard) es un "route group": los paréntesis agrupan rutas que comparten
// este layout sin agregar un segmento a la URL (/members, no /dashboard/members).
import { SidebarNav } from "@/components/layout/sidebar-nav";

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh">
      <aside className="w-56 shrink-0 border-r bg-muted/30 p-4">
        <p className="mb-6 px-3 text-lg font-semibold tracking-tight">
          Gym App
        </p>
        <SidebarNav />
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
