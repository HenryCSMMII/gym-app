import type { Metadata } from "next";
import { Suspense } from "react";

import { StatTileSkeleton } from "@/components/stat-tile";
import { CheckInsTile } from "@/features/checkins/components/check-ins-tile";
import { NewMembersTile } from "@/features/members/components/new-members-tile";
import {
  MembershipKpiTiles,
  MembershipKpiTilesSkeleton,
} from "@/features/memberships/components/membership-kpis";
import {
  RenewalsCards,
  RenewalsCardsSkeleton,
} from "@/features/memberships/components/renewals-card";

export const metadata: Metadata = {
  title: "Dashboard",
};

// El dashboard compone indicadores de varias features (cada una lee sus
// propios datos); ninguna feature importa a otra.
export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          How the gym is doing today, and who to call about renewals.
        </p>
      </div>

      <section
        aria-label="Key metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5"
      >
        <Suspense fallback={<MembershipKpiTilesSkeleton />}>
          <MembershipKpiTiles />
        </Suspense>
        <Suspense fallback={<StatTileSkeleton />}>
          <NewMembersTile />
        </Suspense>
        <Suspense fallback={<StatTileSkeleton />}>
          <CheckInsTile />
        </Suspense>
      </section>

      <Suspense fallback={<RenewalsCardsSkeleton />}>
        <RenewalsCards />
      </Suspense>
    </div>
  );
}
