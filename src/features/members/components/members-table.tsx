/**
 * Lista paginada de miembros. Server Component: lee los searchParams y la
 * base en el servidor. Debe renderizarse dentro de <Suspense>.
 */
import { ChevronLeftIcon, ChevronRightIcon, UsersIcon } from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

  const from = (page - 1) * MEMBERS_PAGE_SIZE + 1;
  const to = from + members.length - 1;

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
              <MemberActionsMenu member={member} />
            </TableCell>
          </TableRow>
        ))}
      </MembersTableShell>

      <nav
        aria-label="Pagination"
        className="flex items-center justify-between text-sm text-muted-foreground"
      >
        <p>
          {members.length > 0
            ? `Showing ${from}–${to} of ${total}`
            : `Page ${page} is empty (${total} members in total)`}
        </p>
        <div className="flex items-center gap-2">
          <PageLink
            href={membersHref({ ...query, page: page - 1 })}
            disabled={page <= 1}
            label="Previous page"
          >
            <ChevronLeftIcon />
          </PageLink>
          <span className="tabular-nums">
            Page {page} of {pageCount}
          </span>
          <PageLink
            href={membersHref({ ...query, page: page + 1 })}
            disabled={page >= pageCount}
            label="Next page"
          >
            <ChevronRightIcon />
          </PageLink>
        </div>
      </nav>
    </div>
  );
}

function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <Button variant="outline" size="icon-sm" disabled aria-label={label}>
        {children}
      </Button>
    );
  }
  // Un enlace real (no un <Button>) para que lectores de pantalla lo anuncien
  // como "enlace"; solo toma el estilo de botón.
  return (
    <Link
      href={href}
      scroll={false}
      aria-label={label}
      className={buttonVariants({ variant: "outline", size: "icon-sm" })}
    >
      {children}
    </Link>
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
