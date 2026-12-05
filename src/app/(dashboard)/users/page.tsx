import type { Metadata } from "next";
import { Suspense } from "react";

import { IfCan } from "@/components/auth/if-can";
import { NewUserButton } from "@/features/users/components/new-user-button";
import {
  UsersTable,
  UsersTableSkeleton,
} from "@/features/users/components/users-table";

export const metadata: Metadata = {
  title: "Users",
};

export default function UsersPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
          <p className="text-muted-foreground">
            People who can sign in to the app, and what they can do.
          </p>
        </div>
        <Suspense fallback={null}>
          <IfCan permission="users:manage">
            <NewUserButton />
          </IfCan>
        </Suspense>
      </div>

      <Suspense fallback={<UsersTableSkeleton />}>
        <UsersTable />
      </Suspense>
    </div>
  );
}
