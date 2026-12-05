/**
 * Reporte del mes: cobros por método, movimiento y asistencia por día de la
 * semana. Server Component: lee searchParams, "hoy" y la base. Va en <Suspense>.
 */
import { StatTile, StatTileSkeleton } from "@/components/stat-tile";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getCurrentUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { formatCents } from "@/lib/format";
import { paymentMethodLabels } from "@/lib/payment-methods";

import { getMonthlyReport } from "../service";
import { reportMonth, type SearchParams } from "./report-month";

export async function MonthlyReport({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await getCurrentUser();
  const { month, today } = await reportMonth(searchParams);
  const report = await getMonthlyReport(month, today, env.APP_TIME_ZONE);
  const { revenue, activity, attendance } = report;
  const busiest = Math.max(...attendance.byWeekday.map((d) => d.count));

  return (
    <div className="space-y-6">
      <section
        aria-label="Month summary"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatTile
          label="Collected"
          value={formatCents(revenue.totalCents)}
          hint={
            revenue.voidedCount > 0
              ? `${revenue.voidedCount} cancelled membership${revenue.voidedCount === 1 ? "" : "s"} not counted`
              : "Payments received this month"
          }
        />
        <StatTile
          label="New members"
          value={String(activity.newMembers)}
          hint="Joined this month"
        />
        <StatTile
          label="Memberships sold"
          value={String(activity.membershipsSold)}
          hint={`${activity.renewals} renewal${activity.renewals === 1 ? "" : "s"}`}
        />
        <StatTile
          label="Check-ins"
          value={String(attendance.total)}
          hint={`${attendance.averagePerDay} per day on average`}
        />
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Collected by payment method</CardTitle>
            <CardDescription>
              Payments of cancelled memberships are not included.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table aria-label="Collected by payment method">
              <TableHeader>
                <TableRow>
                  <TableHead>Method</TableHead>
                  <TableHead className="text-right">Payments</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {revenue.byMethod.map((row) => (
                  <TableRow key={row.method}>
                    <TableCell>{paymentMethodLabels[row.method]}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.count}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCents(row.totalCents)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>Total</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {revenue.byMethod.reduce((sum, row) => sum + row.count, 0)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCents(revenue.totalCents)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Check-ins by day of the week</CardTitle>
            <CardDescription>
              {attendance.total === 0
                ? "No check-ins this month."
                : "Busiest days are highlighted."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table aria-label="Check-ins by day of the week">
              <TableHeader>
                <TableRow>
                  <TableHead>Day</TableHead>
                  <TableHead className="text-right">Check-ins</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendance.byWeekday.map((row) => (
                  <TableRow key={row.day}>
                    <TableCell
                      className={
                        busiest > 0 && row.count === busiest
                          ? "font-semibold"
                          : undefined
                      }
                    >
                      {row.day}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.count}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function MonthlyReportSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <StatTileSkeleton key={i} />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}
