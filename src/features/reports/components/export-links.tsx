/**
 * Descargas CSV del mes elegido (miembros: siempre la lista completa).
 * Server Component: lee searchParams. Va dentro de <Suspense>.
 */
import { DownloadIcon } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { addDays, addMonths } from "@/lib/dates";

import type { ExportDataset } from "../schemas";
import {
  formatMonthYear,
  reportMonth,
  type SearchParams,
} from "./report-month";

const datasets: { dataset: ExportDataset; label: string; monthly: boolean }[] =
  [
    { dataset: "payments", label: "Payments", monthly: true },
    { dataset: "memberships", label: "Memberships sold", monthly: true },
    { dataset: "checkins", label: "Check-ins", monthly: true },
    { dataset: "members", label: "All members", monthly: false },
  ];

export async function ExportLinks({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await getCurrentUser();
  const { month } = await reportMonth(searchParams);
  const from = `${month}-01`;
  const to = addDays(addMonths(from, 1), -1);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Export to CSV</CardTitle>
        <CardDescription>
          Opens in Excel or Google Sheets. Payments, memberships and check-ins
          cover {formatMonthYear(month)}.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {datasets.map(({ dataset, label, monthly }) => (
          <a
            key={dataset}
            href={
              monthly
                ? `/api/export/${dataset}?from=${from}&to=${to}`
                : `/api/export/${dataset}`
            }
            download
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <DownloadIcon data-icon="inline-start" />
            {label}
          </a>
        ))}
      </CardContent>
    </Card>
  );
}

export function ExportLinksSkeleton() {
  return <Skeleton className="h-28 w-full" />;
}
