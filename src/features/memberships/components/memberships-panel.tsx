/**
 * Membresías e historial de pagos de un miembro (se muestra en su ficha).
 * Server Component: lee params, "hoy" y la base. Debe ir dentro de <Suspense>.
 */
import { io } from "next/cache";

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fromIsoDate, todayInTimeZone } from "@/lib/dates";
import { getCurrentUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { formatCents, formatDate } from "@/lib/format";

import { memberIdSchema } from "../schemas";
import { getMembershipsOverview } from "../service";
import { MembershipDialogButton } from "./membership-dialog-button";
import { MembershipStatusBadge } from "./membership-status-badge";

export async function MembershipsPanel({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Verifica la sesión antes de leer datos (redirige al login si no hay).
  await getCurrentUser();
  const id = memberIdSchema.safeParse((await params).id);
  if (!id.success) return null;

  // "Hoy" cambia con el tiempo: io() le indica a Next que esto se calcula en
  // cada request y no se congela en el prerender.
  await io();
  const today = todayInTimeZone(env.APP_TIME_ZONE);

  const result = await getMembershipsOverview(id.data, today);
  if (!result.ok) return null;

  const {
    memberName,
    memberIsActive,
    memberships,
    totalPaidCents,
    totalBalanceCents,
    plans,
  } = result.data;
  const disabledReason = memberIsActive
    ? undefined
    : "Reactivate this member to assign a plan.";
  const defaults = { startDate: result.data.suggestedStartDate };
  const latest = memberships[0];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Memberships</CardTitle>
        <CardDescription>
          {memberships.length === 0
            ? "This member has no memberships yet."
            : `${memberships.length} membership${memberships.length === 1 ? "" : "s"}, most recent first.`}
        </CardDescription>
        <CardAction>
          <MembershipDialogButton
            mode="assign"
            memberId={id.data}
            memberName={memberName}
            plans={plans}
            defaults={defaults}
            disabledReason={disabledReason}
          />
        </CardAction>
      </CardHeader>

      {memberships.length > 0 && (
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Period</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {memberships.map((membership) => (
                <TableRow key={membership.id}>
                  <TableCell className="font-medium">
                    {membership.planName}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatDate(fromIsoDate(membership.startDate))} –{" "}
                    {formatDate(fromIsoDate(membership.endDate))}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCents(membership.priceCents)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {membership.balanceCents > 0 ? (
                      <span className="font-medium text-destructive">
                        {formatCents(membership.balanceCents)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Paid</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <MembershipStatusBadge
                      status={membership.status}
                      daysLeft={membership.daysLeft}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    {membership === latest && (
                      <MembershipDialogButton
                        mode="renew"
                        memberId={id.data}
                        memberName={memberName}
                        plans={plans}
                        defaults={{ ...defaults, planId: latest.planId }}
                        disabledReason={disabledReason}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2}>Total paid</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCents(totalPaidCents)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totalBalanceCents > 0 && (
                    <span className="text-destructive">
                      {formatCents(totalBalanceCents)} due
                    </span>
                  )}
                </TableCell>
                <TableCell colSpan={2} />
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      )}
    </Card>
  );
}

export function MembershipsPanelSkeleton() {
  return <Skeleton className="h-48" />;
}
