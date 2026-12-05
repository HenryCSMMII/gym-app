/**
 * Historial de cambios de un miembro (en su ficha): sus datos y sus
 * membresías. Solo para el dueño; a otro rol no le muestra nada.
 * Server Component: lee params, la sesión y la base. Va dentro de
 * <Suspense fallback={null}> (sin skeleton: recepción no ve el panel).
 */
import Link from "next/link";

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";

import { MEMBER_HISTORY_LIMIT, memberIdSchema } from "../schemas";
import { auditHref } from "../search-params";
import { getMemberHistory } from "../service";
import { AuditEntriesTable } from "./audit-log-table";

export async function MemberHistoryPanel({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!can(user.role, "audit:view")) return null;

  const id = memberIdSchema.safeParse((await params).id);
  if (!id.success) return null;

  const { entries, total } = await getMemberHistory(id.data);
  if (entries.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Change history</CardTitle>
        <CardDescription>
          Who changed this member&apos;s details and memberships. Only owners
          see this.
        </CardDescription>
        <CardAction>
          <Link
            href={auditHref({ member: id.data })}
            className="text-sm font-medium underline-offset-4 hover:underline"
          >
            {total > MEMBER_HISTORY_LIMIT
              ? `View all ${total}`
              : "View with check-ins"}
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent>
        <AuditEntriesTable entries={entries} label="Change history" />
      </CardContent>
    </Card>
  );
}
