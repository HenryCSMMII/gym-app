import type { Metadata } from "next";
import { Suspense } from "react";

import { IfCan } from "@/components/auth/if-can";
import { NewPlanButton } from "@/features/plans/components/new-plan-button";
import {
  PlansTable,
  PlansTableSkeleton,
} from "@/features/plans/components/plans-table";

export const metadata: Metadata = {
  title: "Plans",
};

export default function PlansPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Plans</h1>
          <p className="text-muted-foreground">
            Membership plans offered by the gym.
          </p>
        </div>
        <Suspense fallback={null}>
          <IfCan permission="plans:manage">
            <NewPlanButton />
          </IfCan>
        </Suspense>
      </div>

      {/* La tabla lee de la base en cada request: se transmite (streaming)
          mientras el resto de la página ya se muestra. */}
      <Suspense fallback={<PlansTableSkeleton />}>
        <PlansTable />
      </Suspense>
    </div>
  );
}
