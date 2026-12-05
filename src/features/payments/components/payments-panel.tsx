/**
 * Cobros de un miembro (se muestra en su ficha): por cada membresía, su
 * saldo, sus pagos (con recibo) y el botón para cobrar lo que falta.
 * Server Component: lee params, la sesión y la base. Va dentro de <Suspense>.
 */
import { ReceiptIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import {
  Card,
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
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { fromIsoDate } from "@/lib/dates";
import { env } from "@/lib/env";
import { formatCents, formatDate, formatDayInTimeZone } from "@/lib/format";
import { paymentMethodLabels } from "@/lib/payment-methods";
import { cn } from "@/lib/utils";

import { memberIdSchema } from "../schemas";
import { getMemberPayments, type MembershipPayments } from "../service";
import { RecordPaymentButton } from "./record-payment-button";
import { VoidPaymentButton } from "./void-payment-button";

function periodLabel(membership: MembershipPayments) {
  return `${membership.planName} · ${formatDate(fromIsoDate(membership.startDate))} – ${formatDate(fromIsoDate(membership.endDate))}`;
}

export async function PaymentsPanel({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  const id = memberIdSchema.safeParse((await params).id);
  if (!id.success) return null;

  const memberships = await getMemberPayments(id.data);
  if (!memberships || memberships.length === 0) return null;

  const canRecord = can(user.role, "payments:record");
  const canVoid = can(user.role, "payments:void");
  const totalDue = memberships.reduce((sum, m) => sum + m.balanceCents, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payments</CardTitle>
        <CardDescription>
          {totalDue > 0
            ? `Balance due: ${formatCents(totalDue)}.`
            : "All memberships are paid in full."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {memberships.map((membership) => (
          <section
            key={membership.membershipId}
            aria-label={periodLabel(membership)}
            className="space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-medium">
                  {periodLabel(membership)}
                </h3>
                <p className="text-sm text-muted-foreground tabular-nums">
                  Price {formatCents(membership.priceCents)} · Paid{" "}
                  {formatCents(membership.paidCents)}
                  {membership.balanceCents > 0 && (
                    <>
                      {" · "}
                      <span className="font-medium text-destructive">
                        Due {formatCents(membership.balanceCents)}
                      </span>
                    </>
                  )}
                </p>
              </div>
              {canRecord && membership.balanceCents > 0 && (
                <RecordPaymentButton
                  membershipId={membership.membershipId}
                  membershipLabel={periodLabel(membership)}
                  balanceCents={membership.balanceCents}
                />
              )}
            </div>

            {membership.payments.length > 0 && (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Receipt</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Recorded by</TableHead>
                      <TableHead className="w-28">
                        <span className="sr-only">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {membership.payments.map((payment) => {
                      const voided = payment.voidedAt !== null;
                      return (
                        <TableRow
                          key={payment.id}
                          className={cn(voided && "text-muted-foreground")}
                        >
                          <TableCell className="tabular-nums">
                            #{payment.receiptNumber}
                            {voided && (
                              <Badge variant="outline" className="ml-2">
                                Void
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {formatDayInTimeZone(
                              payment.paidAt,
                              env.APP_TIME_ZONE,
                            )}
                          </TableCell>
                          <TableCell>
                            {paymentMethodLabels[payment.method]}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "text-right tabular-nums",
                              voided && "line-through",
                            )}
                          >
                            {formatCents(payment.amountCents)}
                          </TableCell>
                          <TableCell>{payment.recordedByName ?? "—"}</TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <Link
                              href={`/payments/${payment.id}/receipt`}
                              aria-label={`Receipt #${payment.receiptNumber}`}
                              className="inline-flex items-center gap-1 text-sm hover:underline"
                            >
                              <ReceiptIcon className="size-4" aria-hidden />
                              Receipt
                            </Link>
                            {canVoid && !voided && (
                              <VoidPaymentButton
                                paymentId={payment.id}
                                receiptNumber={payment.receiptNumber}
                              />
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

export function PaymentsPanelSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-4 w-40" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-24 w-full" />
      </CardContent>
    </Card>
  );
}
