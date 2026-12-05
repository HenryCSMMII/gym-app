/**
 * CAPA: repository. Único acceso a la base de datos de la feature payments.
 * Sin reglas de negocio: solo lee y escribe.
 *
 * Lee también Membership, Member, Plan y User (solo los campos necesarios).
 * Ver docs/adr/0005-pagos-saldos-asistencia.md.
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
};

/** Una membresía con sus pagos y su saldo. */
export type MembershipPayments = {
  membershipId: string;
  planName: string;
  startDate: IsoDate;
  endDate: IsoDate;
  priceCents: number;
  paidCents: number;
  balanceCents: number;
  /** Del más reciente al más antiguo (incluye los anulados). */
  payments: PaymentRow[];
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
} as const;

function toPaymentRow({
  recordedBy,
  ...row
}: {
  id: string;
  receiptNumber: number;
  amountCents: number;
  method: PaymentMethod;
  paidAt: Date;
  note: string | null;
  voidedAt: Date | null;
  voidReason: string | null;
  recordedBy: { name: string } | null;
}): PaymentRow {
  return { ...row, recordedByName: recordedBy?.name ?? null };
}

/** Lo pagado: suma de los pagos no anulados. */
function sumValid(payments: { amountCents: number; voidedAt: Date | null }[]) {
  return payments
    .filter((payment) => payment.voidedAt === null)
    .reduce((sum, payment) => sum + payment.amountCents, 0);
}

/** Membresías del miembro (más reciente primero) con sus pagos y saldo. */
export async function findPaymentsByMemberId(
  memberId: string,
): Promise<MembershipPayments[] | null> {
  const member = await db.member.findUnique({
    where: { id: memberId },
    select: {
      memberships: {
        select: {
          id: true,
          startDate: true,
          endDate: true,
          priceCents: true,
          plan: { select: { name: true } },
          payments: {
            select: paymentSelect,
            orderBy: [{ paidAt: "desc" }, { receiptNumber: "desc" }],
          },
        },
        orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      },
    },
  });
  if (!member) return null;

  return member.memberships.map((membership) => {
    const paidCents = sumValid(membership.payments);
    return {
      membershipId: membership.id,
      planName: membership.plan.name,
      startDate: toIsoDate(membership.startDate),
      endDate: toIsoDate(membership.endDate),
      priceCents: membership.priceCents,
      paidCents,
      balanceCents: membership.priceCents - paidCents,
      payments: membership.payments.map(toPaymentRow),
    };
  });
}

/** Precio y lo pagado de una membresía (para validar un cobro). */
export async function findMembershipBalance(
  membershipId: string,
): Promise<{ priceCents: number; paidCents: number } | null> {
  const membership = await db.membership.findUnique({
    where: { id: membershipId },
    select: {
      priceCents: true,
      payments: { select: { amountCents: true, voidedAt: true } },
    },
  });
  return membership
    ? {
        priceCents: membership.priceCents,
        paidCents: sumValid(membership.payments),
      }
    : null;
}

export async function insertPayment(data: {
  membershipId: string;
  amountCents: number;
  method: PaymentMethod;
  note?: string;
  recordedById: string;
}): Promise<{ id: string; receiptNumber: number }> {
  return db.payment.create({
    data,
    select: { id: true, receiptNumber: true },
  });
}

export async function findPaymentStatus(
  paymentId: string,
): Promise<{ id: string; receiptNumber: number; voided: boolean } | null> {
  const payment = await db.payment.findUnique({
    where: { id: paymentId },
    select: { id: true, receiptNumber: true, voidedAt: true },
  });
  return payment
    ? {
        id: payment.id,
        receiptNumber: payment.receiptNumber,
        voided: payment.voidedAt !== null,
      }
    : null;
}

export async function markPaymentVoided(
  paymentId: string,
  reason: string,
  voidedById: string,
): Promise<void> {
  await db.payment.update({
    where: { id: paymentId },
    data: { voidedAt: new Date(), voidReason: reason, voidedById },
  });
}

/** Todo lo que muestra un recibo. */
export type Receipt = PaymentRow & {
  voidedByName: string | null;
  member: { id: string; name: string; email: string };
  membership: {
    planName: string;
    startDate: IsoDate;
    endDate: IsoDate;
    priceCents: number;
  };
  /** Saldo de la membresía justo después de este pago (por número de recibo). */
  balanceAfterCents: number;
};

export async function findReceipt(paymentId: string): Promise<Receipt | null> {
  const payment = await db.payment.findUnique({
    where: { id: paymentId },
    select: {
      ...paymentSelect,
      voidedBy: { select: { name: true } },
      membership: {
        select: {
          startDate: true,
          endDate: true,
          priceCents: true,
          plan: { select: { name: true } },
          member: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          payments: {
            select: { receiptNumber: true, amountCents: true, voidedAt: true },
          },
        },
      },
    },
  });
  if (!payment) return null;

  const { membership, voidedBy, ...row } = payment;
  const paidUpToThis = sumValid(
    membership.payments.filter(
      (other) => other.receiptNumber <= payment.receiptNumber,
    ),
  );
  return {
    ...toPaymentRow(row),
    voidedByName: voidedBy?.name ?? null,
    member: {
      id: membership.member.id,
      name: `${membership.member.firstName} ${membership.member.lastName}`,
      email: membership.member.email,
    },
    membership: {
      planName: membership.plan.name,
      startDate: toIsoDate(membership.startDate),
      endDate: toIsoDate(membership.endDate),
      priceCents: membership.priceCents,
    },
    balanceAfterCents: membership.priceCents - paidUpToThis,
  };
}
