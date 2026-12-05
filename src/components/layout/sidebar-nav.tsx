"use client";

// Componente de cliente solo porque necesita usePathname() para resaltar el
// enlace activo. Todo lo demás del layout se renderiza en el servidor.
import {
  ChartColumnIcon,
  DoorOpenIcon,
  DumbbellIcon,
  HistoryIcon,
  IdCardIcon,
  LayoutDashboardIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/check-in", label: "Check-in", icon: DoorOpenIcon },
  { href: "/members", label: "Members", icon: UsersIcon },
  { href: "/memberships", label: "Memberships", icon: IdCardIcon },
  { href: "/plans", label: "Plans", icon: DumbbellIcon },
  { href: "/reports", label: "Reports", icon: ChartColumnIcon },
] as const;

/** Solo para quien administra usuarios (el dueño). */
const usersItem = {
  href: "/users",
  label: "Users",
  icon: UserCogIcon,
} as const;

/** Solo para quien ve la auditoría (el dueño). */
const activityItem = {
  href: "/audit",
  label: "Activity",
  icon: HistoryIcon,
} as const;

function isActiveHref(href: string, pathname: string | null): boolean {
  if (pathname === null) return false;
  // Segmento completo: "/members/abc" activa Members, "/memberships" no.
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Los enlaces del menú. Con `pathname={null}` no resalta ninguno: es el
 * fallback que se muestra mientras se conoce la URL (ver SidebarNav).
 */
export function SidebarNavLinks({
  pathname,
  showUsers = false,
  showActivity = false,
}: {
  pathname: string | null;
  showUsers?: boolean;
  showActivity?: boolean;
}) {
  const items = [
    ...navItems,
    ...(showUsers ? [usersItem] : []),
    ...(showActivity ? [activityItem] : []),
  ];
  return (
    <nav
      aria-label="Main navigation"
      className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible"
    >
      {items.map(({ href, label, icon: Icon }) => {
        const isActive = isActiveHref(href, pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-sidebar-primary text-sidebar-primary-foreground"
                : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Menú con el enlace activo resaltado. Usa usePathname(): en rutas dinámicas
 * (/members/[id]) la URL solo se conoce al recibir la petición, así que debe
 * renderizarse dentro de <Suspense> con <SidebarNavLinks pathname={null} />.
 */
export function SidebarNav({
  showUsers = false,
  showActivity = false,
}: {
  showUsers?: boolean;
  showActivity?: boolean;
}) {
  return (
    <SidebarNavLinks
      pathname={usePathname()}
      showUsers={showUsers}
      showActivity={showActivity}
    />
  );
}
