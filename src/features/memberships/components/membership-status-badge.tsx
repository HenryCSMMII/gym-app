import { Badge } from "@/components/ui/badge";

import type { MembershipStatus } from "../rules";

function daysText(days: number) {
  if (days === 0) return "today";
  return `in ${days} ${days === 1 ? "day" : "days"}`;
}

export function MembershipStatusBadge({
  status,
  daysLeft,
}: {
  status: MembershipStatus;
  daysLeft: number;
}) {
  switch (status) {
    case "ACTIVE":
      return <Badge>Active</Badge>;
    case "EXPIRING":
      return (
        <Badge
          variant="outline"
          className="border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300"
        >
          Ends {daysText(daysLeft)}
        </Badge>
      );
    case "UPCOMING":
      return <Badge variant="secondary">Upcoming</Badge>;
    case "EXPIRED":
      return <Badge variant="outline">Expired</Badge>;
  }
}
