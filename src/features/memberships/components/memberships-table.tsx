/**
 * Historial global de membresías con vistas (All / Active / Upcoming /
 * Expired). Cada fila lleva una franja y un fondo suave del color de su
 * estado, más un badge con ícono y texto.
 * Server Component: lee searchParams, "hoy" y la base. Va dentro de <Suspense>.
 */
import { IdCardIcon } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";

import { Pagination } from "@/components/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fromIsoDate, todayInTimeZone } from "@/lib/dates";
import { env } from "@/lib/env";
import { formatCents, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import {
  MEMBERSHIPS_PAGE_SIZE,
  type MembershipView,
  membershipViews,
  membershipsQuerySchema,
} from "../schemas";
import { membershipsHref } from "../search-params";
import { listMemberships } from "../service";
import { MembershipStatusBadge } from "./membership-status-badge";
import { statusStyles } from "./status-styles";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const viewLabels: Record<MembershipView, string> = {
  all: "All",
  active: "Active",
  upcoming: "Upcoming",
  expired: "Expired",
};

/** Color de cada pestaña: el mismo punto que identifica las filas. */
const viewDotClass: Record<MembershipView, string | null> = {
  all: null,
  active: "bg-status-active",
  upcoming: "bg-status-upcoming",
  expired: "bg-status-expired",
};

export async function MembershipsTable({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = membershipsQuerySchema.parse(await searchParams);
  await io(); // "hoy" se calcula en cada request
  const today = todayInTimeZone(env.APP_TIME_ZONE);
  const { items, total, page, pageCount, counts } = await listMemberships(
    query,
    today,
  );

  return (
    <div className="space-y-4">
      <nav aria-label="Membership views" className="flex flex-wrap gap-1">
        {membershipViews.map((view) => {
          const isCurrent = view === query.view;
          const dot = viewDotClass[view];
          return (
            <Link
              key={view}
              href={membershipsHref({ view, q: query.q })}
              scroll={false}
              aria-current={isCurrent ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
                isCurrent
                  ? "border-foreground/20 bg-secondary text-foreground"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {dot && (
                <span className={cn("size-2 rounded-full", dot)} aria-hidden />
              )}
              {viewLabels[view]}
              <span className="text-muted-foreground tabular-nums">
                {counts[view]}
              </span>
            </Link>
          );
        })}
      </nav>

      {total === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-12 text-center">
          <IdCardIcon className="size-8 text-muted-foreground" aria-hidden />
          <p className="font-medium">No memberships here</p>
          <p className="text-sm text-muted-foreground">
            {query.q
              ? "No memberships match your search in this view."
              : "Memberships appear here once you assign plans to members."}
          </p>
        </div>
      ) : (
        <>
          <MembershipsTableShell>
            {items.map((item) => (
              <TableRow
                key={item.id}
                data-status={item.status}
                className={cn(statusStyles[item.status].tintClass)}
              >
                <TableCell
                  className={cn(
                    "border-l-4 pl-3 font-medium",
                    statusStyles[item.status].stripeClass,
                  )}
                >
                  <Link
                    href={`/members/${item.memberId}`}
                    className="hover:underline"
                  >
                    {item.memberName}
                  </Link>
                </TableCell>
                <TableCell>{item.planName}</TableCell>
                <TableCell className="tabular-nums">
                  {formatDate(fromIsoDate(item.startDate))} –{" "}
                  {formatDate(fromIsoDate(item.endDate))}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCents(item.pricePaidCents)}
                </TableCell>
                <TableCell>
                  <MembershipStatusBadge
                    status={item.status}
                    daysLeft={item.daysLeft}
                  />
                </TableCell>
              </TableRow>
            ))}
          </MembershipsTableShell>

          <Pagination
            page={page}
            pageCount={pageCount}
            pageSize={MEMBERSHIPS_PAGE_SIZE}
            shown={items.length}
            total={total}
            hrefFor={(target) => membershipsHref({ ...query, page: target })}
          />
        </>
      )}
    </div>
  );
}

function MembershipsTableShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="border-l-4 border-l-transparent pl-3">
              Member
            </TableHead>
            <TableHead>Plan</TableHead>
            <TableHead>Period</TableHead>
            <TableHead className="text-right">Paid</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  );
}

export function MembershipsTableSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-96" />
      <MembershipsTableShell>
        {Array.from({ length: 5 }, (_, i) => (
          <TableRow key={i}>
            {Array.from({ length: 5 }, (_, j) => (
              <TableCell key={j} className={j === 0 ? "pl-3" : undefined}>
                <Skeleton className="h-5 w-full" />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </MembershipsTableShell>
    </div>
  );
}
