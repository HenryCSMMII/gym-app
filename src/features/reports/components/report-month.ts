import { io } from "next/cache";

import { todayInTimeZone } from "@/lib/dates";
import { env } from "@/lib/env";

import { reportQuerySchema } from "../schemas";
import { type Month, resolveMonth } from "../service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Mes del reporte (?month=, o el actual) y "hoy" en la zona del gimnasio. */
export async function reportMonth(
  searchParams: SearchParams,
): Promise<{ month: Month; today: string }> {
  const query = reportQuerySchema.parse(await searchParams);
  await io(); // "hoy" se calcula en cada request
  const today = todayInTimeZone(env.APP_TIME_ZONE);
  return { month: resolveMonth(query.month, today), today };
}

const monthYearFormat = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12" → "December 2026" */
export function formatMonthYear(month: Month): string {
  return monthYearFormat.format(new Date(`${month}-01T00:00:00.000Z`));
}

export type { SearchParams };
