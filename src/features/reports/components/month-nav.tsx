import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";

import { adjacentMonths } from "../service";
import {
  formatMonthYear,
  reportMonth,
  type SearchParams,
} from "./report-month";

const arrow = buttonVariants({ variant: "outline", size: "icon-sm" });

/** Mes del reporte con flechas al anterior y al siguiente (no al futuro). */
export async function MonthNav({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await getCurrentUser();
  const { month, today } = await reportMonth(searchParams);
  const { previous, next } = adjacentMonths(month);
  const nextIsFuture = next > today.slice(0, 7);

  return (
    <nav aria-label="Report month" className="flex items-center gap-2">
      <Link
        href={`/reports?month=${previous}`}
        className={arrow}
        aria-label={`Previous month (${formatMonthYear(previous)})`}
      >
        <ChevronLeftIcon />
      </Link>
      <h2 className="min-w-40 text-center text-lg font-semibold">
        {formatMonthYear(month)}
      </h2>
      {nextIsFuture ? (
        <Button
          variant="outline"
          size="icon-sm"
          disabled
          aria-label="Next month"
        >
          <ChevronRightIcon />
        </Button>
      ) : (
        <Link
          href={`/reports?month=${next}`}
          className={arrow}
          aria-label={`Next month (${formatMonthYear(next)})`}
        >
          <ChevronRightIcon />
        </Link>
      )}
    </nav>
  );
}

export function MonthNavSkeleton() {
  return <Skeleton className="h-8 w-56" />;
}
