import type { Metadata } from "next";
import { Suspense } from "react";

import {
  MembershipsSearch,
  MembershipsSearchSkeleton,
} from "@/features/memberships/components/memberships-search";
import {
  MembershipsTable,
  MembershipsTableSkeleton,
} from "@/features/memberships/components/memberships-table";

export const metadata: Metadata = {
  title: "Memberships",
};

export default function MembershipsPage({
  searchParams,
}: PageProps<"/memberships">) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Memberships</h1>
          <p className="text-muted-foreground">
            Every membership across all members. Assign or renew plans from a
            member&apos;s page.
          </p>
        </div>
        <Suspense fallback={<MembershipsSearchSkeleton />}>
          <MembershipsSearch />
        </Suspense>
      </div>

      <Suspense fallback={<MembershipsTableSkeleton />}>
        <MembershipsTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
