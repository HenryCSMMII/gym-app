import type { Metadata } from "next";
import { Suspense } from "react";

import {
  AuditLogTable,
  AuditLogTableSkeleton,
} from "@/features/audit/components/audit-log-table";

export const metadata: Metadata = {
  title: "Activity",
};

export default function AuditPage({ searchParams }: PageProps<"/audit">) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
        <p className="text-muted-foreground">
          Every change made in the app: who did it and when. Records can&apos;t
          be edited or deleted.
        </p>
      </div>

      <Suspense fallback={<AuditLogTableSkeleton />}>
        <AuditLogTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
