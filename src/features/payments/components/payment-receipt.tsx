/**
 * Recibo de un pago, pensado para imprimir (o "Guardar como PDF"). Al
 * imprimir se ocultan el menú y los botones (clases `print:hidden`).
 * Server Component: lee params y la base. Va dentro de <Suspense>.
 */
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { fromIsoDate } from "@/lib/dates";
import { env } from "@/lib/env";
import { formatCents, formatDate, formatDayInTimeZone } from "@/lib/format";
import { paymentMethodLabels } from "@/lib/payment-methods";

import { paymentIdSchema } from "../schemas";
import { getReceipt } from "../service";
import { PrintButton } from "./print-button";

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

export async function PaymentReceipt({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await getCurrentUser();
  const id = paymentIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const result = await getReceipt(id.data);
  if (!result.ok) notFound();

  const receipt = result.data;
  const voided = receipt.voidedAt !== null;
  const paidAt = formatDayInTimeZone(receipt.paidAt, env.APP_TIME_ZONE);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Link
          href={`/members/${receipt.member.id}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" aria-hidden />
          {receipt.member.name}
        </Link>
        <PrintButton />
      </div>

      <article
        aria-label={`Receipt #${receipt.receiptNumber}`}
        className="relative rounded-lg border bg-card p-6 text-sm print:border-0 print:p-0"
      >
        <header className="mb-4 flex items-start justify-between gap-4 border-b pb-4">
          <div>
            <p className="text-lg font-semibold">{env.GYM_NAME}</p>
            <p className="text-muted-foreground">Payment receipt</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold tabular-nums">
              #{receipt.receiptNumber}
            </p>
            <p className="text-muted-foreground">{paidAt}</p>
          </div>
        </header>

        {voided && (
          <div
            role="status"
            className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-destructive"
          >
            <p className="font-semibold tracking-wide">VOID</p>
            <p>
              Voided
              {receipt.voidedByName ? ` by ${receipt.voidedByName}` : ""}
              {receipt.voidedAt
                ? ` on ${formatDayInTimeZone(receipt.voidedAt, env.APP_TIME_ZONE)}`
                : ""}
              {receipt.voidReason ? `: ${receipt.voidReason}` : "."}
            </p>
          </div>
        )}

        <dl className="divide-y">
          <Row label="Member">
            {receipt.member.name}
            <span className="block text-xs font-normal text-muted-foreground">
              {receipt.member.email}
            </span>
          </Row>
          <Row label="Plan">{receipt.membership.planName}</Row>
          <Row label="Period">
            {formatDate(fromIsoDate(receipt.membership.startDate))} –{" "}
            {formatDate(fromIsoDate(receipt.membership.endDate))}
          </Row>
          <Row label="Membership price">
            {formatCents(receipt.membership.priceCents)}
          </Row>
          <Row label="Payment method">
            {paymentMethodLabels[receipt.method]}
          </Row>
          {receipt.note && <Row label="Note">{receipt.note}</Row>}
          <Row label="Received by">{receipt.recordedByName ?? "—"}</Row>
        </dl>

        <div className="mt-4 flex items-baseline justify-between border-t pt-4">
          <span className="font-medium">Amount paid</span>
          <span
            className={
              voided
                ? "text-2xl font-semibold tabular-nums line-through"
                : "text-2xl font-semibold tabular-nums"
            }
          >
            {formatCents(receipt.amountCents)}
          </span>
        </div>
        {!voided && (
          <p className="mt-1 text-right text-muted-foreground tabular-nums">
            {receipt.balanceAfterCents > 0
              ? `Balance due after this payment: ${formatCents(receipt.balanceAfterCents)}`
              : "Membership paid in full"}
          </p>
        )}
      </article>
    </div>
  );
}

export function PaymentReceiptSkeleton() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
