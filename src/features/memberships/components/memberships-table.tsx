/**
 * Historial global de membresías con vistas (All / Active / Upcoming /
 * Expired), filtros y orden por columna. Cada fila lleva una franja y un
 * fondo suave del color de su estado, más un badge con ícono y texto.
 * Server Component: lee searchParams, "hoy" y la base. Va dentro de <Suspense>.
 */
import { IdCardIcon, XIcon } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";

import { Pagination } from "@/components/pagination";
import { buttonVariants } from "@/components/ui/button";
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
import { getCurrentUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { formatCents, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import {
  hasColumnFilters,
  MEMBERSHIPS_PAGE_SIZE,
  type MembershipView,
  membershipViews,
  parseMembershipsQuery,
} from "../schemas";
import { membershipsHref, withoutColumnFilters } from "../search-params";
import { listMemberships } from "../service";
import {
  EndDateFilter,
  PriceFilter,
  PlanFilter,
  StartDateFilter,
} from "./column-filters";
import { MembershipStatusBadge } from "./membership-status-badge";
import { SortableHeader } from "./sortable-header";
import { statusStyles } from "./status-styles";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const viewLabels: Record<MembershipView, string> = {
  all: "All",
  active: "Active",
  upcoming: "Upcoming",
  expired: "Expired",
  balance: "With balance",
};

/** Color de cada pestaña: el mismo punto que identifica las filas. */
const viewDotClass: Record<MembershipView, string | null> = {
  all: null,
  active: "bg-status-active",
  upcoming: "bg-status-upcoming",
  expired: "bg-status-expired",
  balance: null,
};

export async function MembershipsTable({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  // Verifica la sesión antes de leer datos (redirige al login si no hay).
  await getCurrentUser();
  const query = parseMembershipsQuery(await searchParams);
  await io(); // "hoy" se calcula en cada request
  const today = todayInTimeZone(env.APP_TIME_ZONE);
  const { items, total, page, pageCount, counts, planOptions } =
    await listMemberships(query, today);
  const filtered = hasColumnFilters(query);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Membership views" className="flex flex-wrap gap-1">
          {membershipViews.map((view) => {
            const isCurrent = view === query.view;
            const dot = viewDotClass[view];
            return (
              <Link
                key={view}
                href={membershipsHref({ ...query, view, page: 1 })}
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
                  <span
                    className={cn("size-2 rounded-full", dot)}
                    aria-hidden
                  />
                )}
                {viewLabels[view]}
                <span className="text-muted-foreground tabular-nums">
                  {counts[view]}
                </span>
              </Link>
            );
          })}
        </nav>

        {filtered && (
          <Link
            href={membershipsHref(withoutColumnFilters(query))}
            scroll={false}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <XIcon data-icon="inline-start" />
            Clear column filters
          </Link>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHeader
                label="Member"
                field="member"
                query={query}
                className="border-l-4 border-l-transparent pl-3"
              />
              <SortableHeader
                label="Plan"
                field="plan"
                query={query}
                filter={<PlanFilter plans={planOptions} />}
              />
              <SortableHeader
                label="Start"
                field="start"
                query={query}
                filter={<StartDateFilter />}
              />
              <SortableHeader
                label="End"
                field="end"
                query={query}
                filter={<EndDateFilter />}
              />
              <SortableHeader
                label="Price"
                field="price"
                query={query}
                align="right"
                filter={<PriceFilter />}
              />
              <TableHead className="text-right">Balance</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-40 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <IdCardIcon
                      className="size-8 text-muted-foreground"
                      aria-hidden
                    />
                    <p className="font-medium">No memberships here</p>
                    <p className="text-sm text-muted-foreground">
                      {query.q || filtered
                        ? "No memberships match your search and filters in this view."
                        : "Memberships appear here once you assign plans to members."}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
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
                    {formatDate(fromIsoDate(item.startDate))}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatDate(fromIsoDate(item.endDate))}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCents(item.priceCents)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {item.balanceCents > 0 ? (
                      <span className="font-medium text-destructive">
                        {formatCents(item.balanceCents)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <MembershipStatusBadge
                      status={item.status}
                      daysLeft={item.daysLeft}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {total > 0 && (
        <Pagination
          page={page}
          pageCount={pageCount}
          pageSize={MEMBERSHIPS_PAGE_SIZE}
          shown={items.length}
          total={total}
          hrefFor={(target) => membershipsHref({ ...query, page: target })}
        />
      )}
    </div>
  );
}

export function MembershipsTableSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-96" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}
