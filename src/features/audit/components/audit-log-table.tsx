/**
 * Registro de actividad (/audit): quién cambió qué y cuándo, con filtros y
 * paginación en la URL. Server Component: solo el dueño ve los datos; a otro
 * rol le muestra un aviso. Lee searchParams y la sesión: va dentro de <Suspense>.
 */
import { HistoryIcon, ShieldAlertIcon } from "lucide-react";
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
import { formatDayInTimeZone, formatTimeInTimeZone } from "@/lib/format";

import { AUDIT_PAGE_SIZE, auditQuerySchema } from "../schemas";
import { auditHref } from "../search-params";
import { type AuditEntry, listAuditEntries } from "../service";
import { AuditDetailsView } from "./audit-details";
import { AuditFilters } from "./audit-filters";
import { actionLabel } from "./audit-labels";

export async function AuditLogTable({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!can(user.role, "audit:view")) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-12 text-center">
        <ShieldAlertIcon className="size-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">Only owners can see the activity log</p>
        <p className="text-sm text-muted-foreground">
          Ask the gym owner if you need to know who changed something.
        </p>
      </div>
    );
  }

  const query = auditQuerySchema.parse(await searchParams);
  const page = await listAuditEntries(query, env.APP_TIME_ZONE);

  return (
    <div className="space-y-4">
      <AuditFilters query={query} actors={page.actors} />
      {page.total === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-12 text-center">
          <HistoryIcon className="size-8 text-muted-foreground" aria-hidden />
          <p className="font-medium">No activity found</p>
          <p className="text-sm text-muted-foreground">
            Changes will appear here as people use the app.
          </p>
        </div>
      ) : (
        <>
          <AuditEntriesTable entries={page.entries} label="Activity log" />
          <Pagination
            page={page.page}
            pageCount={page.pageCount}
            pageSize={AUDIT_PAGE_SIZE}
            shown={page.entries.length}
            total={page.total}
            hrefFor={(n) => auditHref({ ...query, page: n })}
          />
        </>
      )}
    </div>
  );
}

/** Tabla de registros. La usan /audit y la ficha del miembro. */
export function AuditEntriesTable({
  entries,
  label,
}: {
  entries: AuditEntry[];
  /** Nombre accesible de la tabla. */
  label: string;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">When</TableHead>
            <TableHead>User</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Record</TableHead>
            <TableHead>Details</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((entry) => (
            <TableRow key={entry.id} className="align-top">
              <TableCell className="pl-4 whitespace-nowrap">
                {formatDayInTimeZone(entry.createdAt, env.APP_TIME_ZONE)}
                <span className="block text-xs text-muted-foreground">
                  {formatTimeInTimeZone(entry.createdAt, env.APP_TIME_ZONE)}
                </span>
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {entry.actorName ?? (
                  <span className="text-muted-foreground">System</span>
                )}
              </TableCell>
              <TableCell className="font-medium whitespace-nowrap">
                {actionLabel(entry.action)}
              </TableCell>
              <TableCell className="min-w-40">
                <RecordLink entry={entry} />
              </TableCell>
              <TableCell className="min-w-56 text-sm whitespace-normal">
                <AuditDetailsView
                  action={entry.action}
                  details={entry.details}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** El registro afectado; enlaza a la ficha del miembro si sigue existiendo. */
function RecordLink({ entry }: { entry: AuditEntry }) {
  if (!entry.memberId || entry.action === "member.deleted") {
    return <>{entry.entityLabel}</>;
  }
  return (
    <Link href={`/members/${entry.memberId}`} className="hover:underline">
      {entry.entityLabel}
    </Link>
  );
}

export function AuditLogTableSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-14 w-full max-w-3xl" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
