/**
 * CAPA: repository. Lectura de pagos (historial y recibos). Sin escrituras:
 * el pago se crea al asignar la membresía y se anula al cancelarla, ambos en
 * la feature memberships. Ver docs/adr/0006-pago-unico-por-adelantado.md.
 *
 * Lee también Membership, Member, Plan y User (solo los campos necesarios).
 */
import { type IsoDate, toIsoDate } from "@/lib/dates";
import { db } from "@/lib/db";
import type { PaymentMethod } from "@/lib/payment-methods";

/** Un pago tal como lo muestra la app. */
export type PaymentRow = {
  id: string;
  receiptNumber: number;
  amountCents: number;
  method: PaymentMethod;
  paidAt: Date;
  note: string | null;
  /** Quién lo registró (null en pagos migrados de antes). */
  recordedByName: string | null;
  voidedAt: Date | null;
  voidReason: string | null;
  membership: { planName: string; startDate: IsoDate; endDate: IsoDate };
};

const paymentSelect = {
  id: true,
  receiptNumber: true,
  amountCents: true,
  method: true,
  paidAt: true,
  note: true,
  voidedAt: true,
  voidReason: true,
  recordedBy: { select: { name: true } },
  membership: {
    select: {
      startDate: true,
      endDate: true,
      plan: { select: { name: true } },
    },
  },
} as const;

type PaymentSelected = {
  id: string;
  receiptNumber: number;
  amountCents: number;
  method: PaymentMethod;
  paidAt: Date;
  note: string | null;
  voidedAt: Date | null;
  voidReason: string | null;
  recordedBy: { name: string } | null;
  membership: { startDate: Date; endDate: Date; plan: { name: string } };
};

function toPaymentRow({
  recordedBy,
  membership,
  ...row
}: PaymentSelected): PaymentRow {
  return {
    ...row,
    recordedByName: recordedBy?.name ?? null,
    membership: {
      planName: membership.plan.name,
      startDate: toIsoDate(membership.startDate),
      endDate: toIsoDate(membership.endDate),
    },
  };
}

/** Pagos de un miembro, del más reciente al más antiguo (incluye anulados). */
export async function findPaymentsByMemberId(
  memberId: string,
): Promise<PaymentRow[]> {
  const rows = await db.payment.findMany({
    where: { membership: { memberId } },
    select: paymentSelect,
    orderBy: [{ paidAt: "desc" }, { receiptNumber: "desc" }],
  });
  return rows.map(toPaymentRow);
}

/** Todo lo que muestra un recibo. */
export type Receipt = PaymentRow & {
  voidedByName: string | null;
  member: { id: string; name: string; email: string };
};

export async function findReceipt(paymentId: string): Promise<Receipt | null> {
  const payment = await db.payment.findUnique({
    where: { id: paymentId },
    select: {
      ...paymentSelect,
      voidedBy: { select: { name: true } },
      membership: {
        select: {
          ...paymentSelect.membership.select,
          member: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      },
    },
  });
  if (!payment) return null;

  const { voidedBy, ...row } = payment;
  const { member } = payment.membership;
  return {
    ...toPaymentRow(row),
    voidedByName: voidedBy?.name ?? null,
    member: {
      id: member.id,
      name: `${member.firstName} ${member.lastName}`,
      email: member.email,
    },
  };
}
