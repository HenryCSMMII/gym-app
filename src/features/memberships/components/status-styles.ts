import {
  BanIcon,
  CalendarClockIcon,
  CircleCheckIcon,
  HistoryIcon,
  type LucideIcon,
  TriangleAlertIcon,
} from "lucide-react";

import type { MembershipStatus } from "../rules";

/**
 * Apariencia de cada estado de membresía. El color nunca va solo: siempre
 * acompaña a un ícono y un texto (accesible con daltonismo y en impresión).
 * Las clases son strings completos para que Tailwind las detecte.
 */
export const statusStyles: Record<
  MembershipStatus,
  {
    icon: LucideIcon;
    /** Color del ícono (una "marca", no texto). */
    iconClass: string;
    /** Franja a la izquierda de la fila. */
    stripeClass: string;
    /** Fondo suave de la fila / badge. */
    tintClass: string;
    /** Borde del badge. */
    borderClass: string;
  }
> = {
  ACTIVE: {
    icon: CircleCheckIcon,
    iconClass: "text-status-active",
    stripeClass: "border-l-status-active",
    tintClass: "bg-status-active/8",
    borderClass: "border-status-active/50",
  },
  EXPIRING: {
    icon: TriangleAlertIcon,
    iconClass: "text-status-expiring",
    stripeClass: "border-l-status-expiring",
    tintClass: "bg-status-expiring/8",
    borderClass: "border-status-expiring/50",
  },
  UPCOMING: {
    icon: CalendarClockIcon,
    iconClass: "text-status-upcoming",
    stripeClass: "border-l-status-upcoming",
    tintClass: "bg-status-upcoming/8",
    borderClass: "border-status-upcoming/50",
  },
  EXPIRED: {
    icon: HistoryIcon,
    iconClass: "text-status-expired",
    stripeClass: "border-l-status-expired",
    tintClass: "bg-status-expired/8",
    borderClass: "border-status-expired/50",
  },
  // Sin color de estado: gris neutro (no compite con los 4 validados).
  CANCELLED: {
    icon: BanIcon,
    iconClass: "text-muted-foreground",
    stripeClass: "border-l-muted-foreground/40",
    tintClass: "bg-muted/60",
    borderClass: "border-border",
  },
};

export function statusLabel(status: MembershipStatus, daysLeft: number) {
  switch (status) {
    case "ACTIVE":
      return "Active";
    case "EXPIRING":
      return daysLeft === 0
        ? "Ends today"
        : `Ends in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}`;
    case "UPCOMING":
      return "Upcoming";
    case "EXPIRED":
      return "Expired";
    case "CANCELLED":
      return "Cancelled";
  }
}
