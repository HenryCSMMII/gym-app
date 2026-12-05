/**
 * Altas del mes, comparadas con el mes anterior (dashboard).
 * Server Component: lee "hoy" y la base. Va dentro de <Suspense>.
 */
import { io } from "next/cache";

import { StatTile } from "@/components/stat-tile";
import { todayInTimeZone } from "@/lib/dates";
import { getCurrentUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { formatMonth } from "@/lib/format";

import { getNewMemberStats } from "../service";

export async function NewMembersTile() {
  // Verifica la sesión antes de leer datos (redirige al login si no hay).
  await getCurrentUser();
  await io(); // "hoy" se calcula en cada request
  const today = todayInTimeZone(env.APP_TIME_ZONE);
  const stats = await getNewMemberStats(today, env.APP_TIME_ZONE);
  const diff = stats.thisMonth - stats.lastMonth;

  return (
    <StatTile
      label="New members this month"
      value={String(stats.thisMonth)}
      delta={{
        text: `${diff > 0 ? "+" : diff < 0 ? "−" : "±"}${Math.abs(diff)} vs ${formatMonth(stats.lastMonthStart)}`,
        direction: diff > 0 ? "up" : diff < 0 ? "down" : "flat",
        upIsGood: true,
      }}
      href="/members"
    />
  );
}
