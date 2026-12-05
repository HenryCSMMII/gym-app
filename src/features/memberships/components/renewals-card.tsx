/**
 * "A quién llamar": membresías sin renovar que terminan esta semana y las
 * que vencieron en los últimos 30 días. Server Component, va en <Suspense>.
 */
import { PhoneIcon } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fromIsoDate, todayInTimeZone } from "@/lib/dates";
import { getCurrentUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { MembershipStatus } from "../rules";
import {
  getRenewalLists,
  LAPSED_WINDOW_DAYS,
  type RenewalItem,
} from "../service";
import { MembershipStatusBadge } from "./membership-status-badge";
import { statusStyles } from "./status-styles";

export async function RenewalsCards() {
  // Verifica la sesión antes de leer datos (redirige al login si no hay).
  await getCurrentUser();
  await io(); // "hoy" se calcula en cada request
  const today = todayInTimeZone(env.APP_TIME_ZONE);
  const { endingSoon, lapsed } = await getRenewalLists(today);

  return (
    <div id="renewals" className="grid scroll-mt-8 gap-6 lg:grid-cols-2">
      <RenewalList
        title="Ending this week"
        description="Not renewed yet. Reach out before they expire."
        emptyText="Nobody's membership ends this week without a renewal."
        items={endingSoon}
        status="EXPIRING"
      />
      <RenewalList
        title="Recently lapsed"
        description={`Expired in the last ${LAPSED_WINDOW_DAYS} days and not renewed.`}
        emptyText="No lapsed memberships in the last 30 days."
        items={lapsed}
        status="EXPIRED"
      />
    </div>
  );
}

function RenewalList({
  title,
  description,
  emptyText,
  items,
  status,
}: {
  title: string;
  description: string;
  emptyText: string;
  items: RenewalItem[];
  status: Extract<MembershipStatus, "EXPIRING" | "EXPIRED">;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {title}{" "}
          <span className="font-normal text-muted-foreground">
            ({items.length})
          </span>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <ul className="divide-y rounded-lg border" aria-label={title}>
            {items.map((item) => (
              <li
                key={item.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-l-4 px-3 py-2.5 text-sm first:rounded-tl-lg last:rounded-bl-lg",
                  statusStyles[status].stripeClass,
                )}
              >
                <div className="min-w-0 space-y-0.5">
                  <Link
                    href={`/members/${item.memberId}`}
                    className="font-medium hover:underline"
                  >
                    {item.memberName}
                  </Link>
                  <p className="text-muted-foreground">
                    {item.planName} · {status === "EXPIRED" ? "ended" : "ends"}{" "}
                    {formatDate(fromIsoDate(item.endDate))}
                  </p>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  {item.phone ? (
                    <a
                      href={`tel:${item.phone.replace(/[^\d+]/g, "")}`}
                      className="inline-flex items-center gap-1 whitespace-nowrap text-muted-foreground hover:text-foreground"
                    >
                      <PhoneIcon className="size-3.5" aria-hidden />
                      {item.phone}
                    </a>
                  ) : (
                    <a
                      href={`mailto:${item.email}`}
                      className="break-all text-muted-foreground hover:text-foreground"
                    >
                      {item.email}
                    </a>
                  )}
                  {status === "EXPIRING" ? (
                    <MembershipStatusBadge
                      status="EXPIRING"
                      daysLeft={item.daysLeft}
                    />
                  ) : (
                    <span className="text-muted-foreground tabular-nums">
                      {-item.daysLeft} {item.daysLeft === -1 ? "day" : "days"}{" "}
                      ago
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function RenewalsCardsSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Skeleton className="h-56" />
      <Skeleton className="h-56" />
    </div>
  );
}
