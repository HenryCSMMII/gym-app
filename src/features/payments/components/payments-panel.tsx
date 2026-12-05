/**
 * Historial de pagos de un miembro (en su ficha): uno por membresía, con su
 * recibo. Los de membresías canceladas aparecen anulados ("Void").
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
import { getCurrentUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { formatCents, formatDayInTimeZone } from "@/lib/format";
import { paymentMethodLabels } from "@/lib/payment-methods";
import { cn } from "@/lib/utils";

import { memberIdSchema } from "../schemas";
import { getMemberPayments } from "../service";

export async function PaymentsPanel({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await getCurrentUser();
  const id = memberIdSchema.safeParse((await params).id);
  if (!id.success) return null;

  const payments = await getMemberPayments(id.data);
  if (payments.length === 0) return null;

  const total = payments
    .filter((payment) => payment.voidedAt === null)
    .reduce((sum, payment) => sum + payment.amountCents, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payments</CardTitle>
        <CardDescription>
          {formatCents(total)} paid in total. Each membership is paid in full
          when it&apos;s assigned.
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table aria-label="Payments">
          <TableHeader>
            <TableRow>
              <TableHead>Receipt</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Method</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Received by</TableHead>
              <TableHead className="w-24">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => {
              const voided = payment.voidedAt !== null;
              return (
                <TableRow
                  key={payment.id}
                  className={cn(voided && "text-muted-foreground")}
                >
                  <TableCell className="whitespace-nowrap tabular-nums">
                    #{payment.receiptNumber}
                    {voided && (
                      <Badge variant="outline" className="ml-2">
                        Void
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDayInTimeZone(payment.paidAt, env.APP_TIME_ZONE)}
                  </TableCell>
                  <TableCell>{payment.membership.planName}</TableCell>
                  <TableCell>{paymentMethodLabels[payment.method]}</TableCell>
                  <TableCell
                    className={cn(
                      "text-right tabular-nums",
                      voided && "line-through",
                    )}
                  >
                    {formatCents(payment.amountCents)}
                  </TableCell>
                  <TableCell>{payment.recordedByName ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={`/payments/${payment.id}/receipt`}
                      aria-label={`Receipt #${payment.receiptNumber}`}
                      className="inline-flex items-center gap-1 text-sm hover:underline"
                    >
                      <ReceiptIcon className="size-4" aria-hidden />
                      Receipt
                    </Link>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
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
      <CardContent>
        <Skeleton className="h-24 w-full" />
      </CardContent>
    </Card>
  );
}
