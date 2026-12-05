import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import type { MembershipStatus } from "../rules";
import { statusLabel, statusStyles } from "./status-styles";

/** Estado con ícono + texto (el color nunca va solo). */
export function MembershipStatusBadge({
  status,
  daysLeft,
}: {
  status: MembershipStatus;
  daysLeft: number;
}) {
  const style = statusStyles[status];
  const Icon = style.icon;
  return (
    <Badge
      variant="outline"
      className={cn("text-foreground", style.tintClass, style.borderClass)}
    >
      <Icon className={style.iconClass} aria-hidden data-icon="inline-start" />
      {statusLabel(status, daysLeft)}
    </Badge>
  );
}
