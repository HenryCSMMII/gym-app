import type { Metadata } from "next";
import { Suspense } from "react";

import {
  ExportLinks,
  ExportLinksSkeleton,
} from "@/features/reports/components/export-links";
import {
  MonthNav,
  MonthNavSkeleton,
} from "@/features/reports/components/month-nav";
import {
  MonthlyReport,
  MonthlyReportSkeleton,
} from "@/features/reports/components/monthly-report";
import {
  OutstandingBalances,
  OutstandingBalancesSkeleton,
} from "@/features/reports/components/outstanding-balances";

export const metadata: Metadata = {
  title: "Reports",
};

export default function ReportsPage({ searchParams }: PageProps<"/reports">) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="text-muted-foreground">
            Money collected, activity and attendance, month by month.
          </p>
        </div>
        <Suspense fallback={<MonthNavSkeleton />}>
          <MonthNav searchParams={searchParams} />
        </Suspense>
      </div>

      <Suspense fallback={<MonthlyReportSkeleton />}>
        <MonthlyReport searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={<OutstandingBalancesSkeleton />}>
        <OutstandingBalances />
      </Suspense>

      <Suspense fallback={<ExportLinksSkeleton />}>
        <ExportLinks searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
