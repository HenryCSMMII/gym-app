import type { Metadata } from "next";
import { Suspense } from "react";

import {
  CheckInResults,
  CheckInResultsSkeleton,
} from "@/features/checkins/components/check-in-results";
import {
  CheckInSearch,
  CheckInSearchSkeleton,
} from "@/features/checkins/components/check-in-search";
import {
  TodaysCheckIns,
  TodaysCheckInsSkeleton,
} from "@/features/checkins/components/todays-check-ins";

export const metadata: Metadata = {
  title: "Check-in",
};

export default function CheckInPage({ searchParams }: PageProps<"/check-in">) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Check-in</h1>
        <p className="text-muted-foreground">
          Find a member at the front desk and record their visit.
        </p>
      </div>

      <div className="space-y-3">
        <Suspense fallback={<CheckInSearchSkeleton />}>
          <CheckInSearch />
        </Suspense>
        <Suspense fallback={<CheckInResultsSkeleton />}>
          <CheckInResults searchParams={searchParams} />
        </Suspense>
      </div>

      <Suspense fallback={<TodaysCheckInsSkeleton />}>
        <TodaysCheckIns />
      </Suspense>
    </div>
  );
}
