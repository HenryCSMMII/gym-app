import type { Metadata } from "next";
import { Suspense } from "react";

import {
  MembersTable,
  MembersTableSkeleton,
} from "@/features/members/components/members-table";
import {
  MembersToolbar,
  MembersToolbarSkeleton,
} from "@/features/members/components/members-toolbar";
import { NewMemberButton } from "@/features/members/components/new-member-button";

export const metadata: Metadata = {
  title: "Members",
};

export default function MembersPage({ searchParams }: PageProps<"/members">) {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
          <p className="text-muted-foreground">People registered at the gym.</p>
        </div>
        <NewMemberButton />
      </div>

      {/* Búsqueda y lista dependen de la URL y de la BD: se transmiten
          (streaming) dentro de Suspense mientras el encabezado ya se muestra. */}
      <Suspense fallback={<MembersToolbarSkeleton />}>
        <MembersToolbar />
      </Suspense>
      <Suspense fallback={<MembersTableSkeleton />}>
        <MembersTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
