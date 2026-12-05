/**
 * Entradas de hoy comparadas con ayer (dashboard).
 * Server Component: lee "hoy" y la base. Va dentro de <Suspense>.
 */
import { io } from "next/cache";

import { StatTile } from "@/components/stat-tile";
import { getCurrentUser } from "@/lib/auth/session";
import { todayInTimeZone } from "@/lib/dates";
import { env } from "@/lib/env";

import { getCheckInStats } from "../service";

export async function CheckInsTile() {
  await getCurrentUser();
  await io(); // "hoy" se calcula en cada request
  const today = todayInTimeZone(env.APP_TIME_ZONE);
  const stats = await getCheckInStats(today, env.APP_TIME_ZONE);
  const diff = stats.today - stats.yesterday;

  return (
    <StatTile
      label="Check-ins today"
      value={String(stats.today)}
      href="/check-in"
      delta={{
        text: `${diff > 0 ? "+" : diff < 0 ? "−" : "±"}${Math.abs(diff)} vs yesterday`,
        direction: diff > 0 ? "up" : diff < 0 ? "down" : "flat",
        upIsGood: true,
      }}
    />
  );
}
