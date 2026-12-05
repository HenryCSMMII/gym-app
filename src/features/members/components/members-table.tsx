/**
 * Lista paginada de miembros. Server Component: lee los searchParams y la
 * base en el servidor. Debe renderizarse dentro de <Suspense>.
 */
import { UsersIcon } from "lucide-react";
import Link from "next/link";

import { Pagination } from "@/components/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { formatDayInTimeZone } from "@/lib/format";
import { cn } from "@/lib/utils";

import { MEMBERS_PAGE_SIZE, membersQuerySchema } from "../schemas";
import { membersHref } from "../search-params";
import { listMembers } from "../service";
import { MemberActionsMenu } from "./member-actions-menu";
import { MemberStatusBadge } from "./member-status-badge";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function MembersTableShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Joined</TableHead>
            <TableHead className="w-12">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  );
}

export async function MembersTable({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  // Verifica la sesión antes de leer datos (redirige al login si no hay).
  const user = await getCurrentUser();
  const canDelete = can(user.role, "members:delete");
  const query = membersQuerySchema.parse(await searchParams);
  const { members, total, page, pageCount } = await listMembers(query);
  const isFiltered = query.q !== "" || query.status !== "all";

  if (total === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-12 text-center">
        <UsersIcon className="size-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">
          {isFiltered ? "No members match your search" : "No members yet"}
        </p>
        <p className="text-sm text-muted-foreground">
          {isFiltered
            ? "Try a different name or email, or clear the filters."
            : "Add your first member to get started."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <MembersTableShell>
        {members.map((member) => (
          <TableRow
            key={member.id}
            className={cn(
              member.status === "INACTIVE" && "text-muted-foreground",
            )}
          >
            <TableCell className="pl-4 font-medium">
              <Link href={`/members/${member.id}`} className="hover:underline">
                {member.firstName} {member.lastName}
              </Link>
            </TableCell>
            <TableCell>{member.email}</TableCell>
            <TableCell>{member.phone ?? "—"}</TableCell>
            <TableCell>
              <MemberStatusBadge status={member.status} />
            </TableCell>
            <TableCell className="tabular-nums">
              {formatDayInTimeZone(member.createdAt, env.APP_TIME_ZONE)}
            </TableCell>
            <TableCell>
              <MemberActionsMenu member={member} canDelete={canDelete} />
            </TableCell>
          </TableRow>
        ))}
      </MembersTableShell>

      <Pagination
        page={page}
        pageCount={pageCount}
        pageSize={MEMBERS_PAGE_SIZE}
        shown={members.length}
        total={total}
        hrefFor={(target) => membersHref({ ...query, page: target })}
      />
    </div>
  );
}

export function MembersTableSkeleton() {
  return (
    <MembersTableShell>
      {Array.from({ length: 5 }, (_, i) => (
        <TableRow key={i}>
          {Array.from({ length: 6 }, (_, j) => (
            <TableCell key={j} className={j === 0 ? "pl-4" : undefined}>
              <Skeleton className="h-5 w-full" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </MembersTableShell>
  );
}
