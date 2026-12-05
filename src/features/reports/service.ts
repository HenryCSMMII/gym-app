/**
 * CAPA: service. Reportes del mes y exportaciones CSV.
 *
 * - Los meses y días son los del gimnasio (APP_TIME_ZONE), no los del servidor.
 * - Ingresos = lo cobrado (pagos no anulados por fecha de pago), igual que el
 *   dashboard. Los anulados se informan aparte.
 * - Promedio de visitas por día: sobre los días transcurridos del mes (si es
 *   el mes en curso) o sobre todos sus días.
 * - Exportar: miembros siempre completos; membresías por fecha de venta,
 *   pagos por fecha de pago y entradas por fecha, dentro del rango pedido.
 */
import { centsToCsvAmount, toCsv } from "@/lib/csv";
import {
  addDays,
  addMonths,
  daysBetween,
  type IsoDate,
  startOfDayInTimeZone,
  todayInTimeZone,
  toIsoDate,
} from "@/lib/dates";
import {
  PAYMENT_METHODS,
  type PaymentMethod,
  paymentMethodLabels,
} from "@/lib/payment-methods";

import * as repository from "./repository";
import type { OutstandingBalance } from "./repository";
import type { ExportParams } from "./schemas";

export type { OutstandingBalance };

/** "YYYY-MM" */
export type Month = string;

export const WEEKDAYS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

/** El mes pedido, o el mes en curso si no se pidió ninguno. */
export function resolveMonth(month: Month | undefined, today: IsoDate): Month {
  return month ?? today.slice(0, 7);
}

/** Meses vecinos para navegar: ("2026-01") → { previous: "2025-12", next: "2026-02" }. */
export function adjacentMonths(month: Month) {
  return {
    previous: addMonths(`${month}-01`, -1).slice(0, 7),
    next: addMonths(`${month}-01`, 1).slice(0, 7),
  };
}

/** [inicio, fin) del mes en la zona del gimnasio. */
function monthRange(month: Month, timeZone: string) {
  return {
    from: startOfDayInTimeZone(`${month}-01`, timeZone),
    to: startOfDayInTimeZone(addMonths(`${month}-01`, 1), timeZone),
  };
}

/** Días del mes que cuentan para el promedio (0 si el mes aún no empezó). */
export function daysElapsed(month: Month, today: IsoDate): number {
  const first = `${month}-01`;
  const nextFirst = addMonths(first, 1);
  if (today < first) return 0;
  if (today >= nextFirst) return daysBetween(first, nextFirst);
  return daysBetween(first, today) + 1;
}

function weekdayOf(instant: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone,
  }).format(instant) as (typeof WEEKDAYS)[number];
}

export type MonthlyReport = {
  month: Month;
  revenue: {
    totalCents: number;
    byMethod: { method: PaymentMethod; totalCents: number; count: number }[];
    voidedCount: number;
  };
  activity: { newMembers: number; membershipsSold: number; renewals: number };
  attendance: {
    total: number;
    averagePerDay: number;
    byWeekday: { day: (typeof WEEKDAYS)[number]; count: number }[];
  };
};

export async function getMonthlyReport(
  month: Month,
  today: IsoDate,
  timeZone: string,
): Promise<MonthlyReport> {
  const range = monthRange(month, timeZone);
  const [byMethod, voidedCount, newMembers, sold, checkIns] = await Promise.all(
    [
      repository.sumPaymentsByMethod(range),
      repository.countVoidedPayments(range),
      repository.countMembersJoined(range),
      repository.countMembershipsSold(range),
      repository.findCheckInTimes(range),
    ],
  );

  // Todos los métodos, aunque no tengan cobros (0), en orden fijo.
  const methods = PAYMENT_METHODS.map(
    (method) =>
      byMethod.find((row) => row.method === method) ?? {
        method,
        totalCents: 0,
        count: 0,
      },
  );

  const perWeekday = new Map<string, number>();
  for (const at of checkIns) {
    const day = weekdayOf(at, timeZone);
    perWeekday.set(day, (perWeekday.get(day) ?? 0) + 1);
  }
  const days = daysElapsed(month, today);

  return {
    month,
    revenue: {
      totalCents: methods.reduce((sum, row) => sum + row.totalCents, 0),
      byMethod: methods,
      voidedCount,
    },
    activity: {
      newMembers,
      membershipsSold: sold.sold,
      renewals: sold.renewals,
    },
    attendance: {
      total: checkIns.length,
      averagePerDay:
        days > 0 ? Math.round((checkIns.length / days) * 10) / 10 : 0,
      byWeekday: WEEKDAYS.map((day) => ({
        day,
        count: perWeekday.get(day) ?? 0,
      })),
    },
  };
}

export function getOutstandingBalances(): Promise<OutstandingBalance[]> {
  return repository.findOutstandingBalances();
}

// ── Exportaciones CSV ──────────────────────────────────────────────────────

/** "2026-12-04" y "07:15" de un instante, en la zona del gimnasio. */
function localDateTime(instant: Date, timeZone: string) {
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(instant);
  return { date: todayInTimeZone(timeZone, instant), time };
}

const fullName = (person: { firstName: string; lastName: string }) =>
  `${person.firstName} ${person.lastName}`;

/** Nombre del archivo: payments_2026-12-01_2026-12-31.csv o members.csv. */
export function exportFilename({ dataset, from, to }: ExportParams): string {
  if (dataset === "members" || (!from && !to)) return `${dataset}.csv`;
  return `${dataset}_${from ?? "start"}_${to ?? "today"}.csv`;
}

export async function buildExport(
  params: ExportParams,
  timeZone: string,
): Promise<{ filename: string; csv: string }> {
  // Rango inclusive en días del gimnasio → instantes [from, to).
  const range =
    params.from || params.to
      ? {
          from: startOfDayInTimeZone(params.from ?? "1970-01-01", timeZone),
          to: startOfDayInTimeZone(
            addDays(params.to ?? todayInTimeZone(timeZone), 1),
            timeZone,
          ),
        }
      : undefined;

  const filename = exportFilename(params);
  switch (params.dataset) {
    case "members": {
      const rows = await repository.findMembersForExport();
      return {
        filename,
        csv: toCsv(
          [
            "First name",
            "Last name",
            "Email",
            "Phone",
            "Status",
            "Member since",
          ],
          rows.map((row) => [
            row.firstName,
            row.lastName,
            row.email,
            row.phone,
            row.status === "ACTIVE" ? "Active" : "Inactive",
            localDateTime(row.createdAt, timeZone).date,
          ]),
        ),
      };
    }
    case "memberships": {
      const rows = await repository.findMembershipsForExport(range);
      return {
        filename,
        csv: toCsv(
          [
            "Member",
            "Email",
            "Plan",
            "Start",
            "End",
            "Price",
            "Paid",
            "Balance",
            "Sold on",
          ],
          rows.map((row) => {
            const paid = row.payments.reduce((s, p) => s + p.amountCents, 0);
            return [
              fullName(row.member),
              row.member.email,
              row.plan.name,
              toIsoDate(row.startDate),
              toIsoDate(row.endDate),
              centsToCsvAmount(row.priceCents),
              centsToCsvAmount(paid),
              centsToCsvAmount(row.priceCents - paid),
              localDateTime(row.createdAt, timeZone).date,
            ];
          }),
        ),
      };
    }
    case "payments": {
      const rows = await repository.findPaymentsForExport(range);
      return {
        filename,
        csv: toCsv(
          [
            "Receipt",
            "Date",
            "Time",
            "Member",
            "Email",
            "Plan",
            "Method",
            "Amount",
            "Status",
            "Void reason",
            "Recorded by",
            "Note",
          ],
          rows.map((row) => {
            const { date, time } = localDateTime(row.paidAt, timeZone);
            return [
              row.receiptNumber,
              date,
              time,
              fullName(row.membership.member),
              row.membership.member.email,
              row.membership.plan.name,
              paymentMethodLabels[row.method],
              centsToCsvAmount(row.amountCents),
              row.voidedAt ? "Void" : "Valid",
              row.voidReason,
              row.recordedBy?.name,
              row.note,
            ];
          }),
        ),
      };
    }
    case "checkins": {
      const rows = await repository.findCheckInsForExport(range);
      return {
        filename,
        csv: toCsv(
          ["Date", "Time", "Member", "Email", "Checked in by"],
          rows.map((row) => {
            const { date, time } = localDateTime(row.checkedInAt, timeZone);
            return [
              date,
              time,
              fullName(row.member),
              row.member.email,
              row.recordedBy?.name,
            ];
          }),
        ),
      };
    }
  }
}
