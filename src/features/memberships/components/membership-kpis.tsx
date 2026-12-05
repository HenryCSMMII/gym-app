/**
 * Indicadores de membresías para el dashboard (3 tarjetas).
 * Server Component: lee "hoy" y la base. Va dentro de <Suspense>.
 */
import { io } from "next/cache";

import { StatTile, StatTileSkeleton } from "@/components/stat-tile";
import { todayInTimeZone } from "@/lib/dates";
import { getCurrentUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { formatCents, formatMonth } from "@/lib/format";

import { getMembershipStats } from "../service";

export async function MembershipKpiTiles() {
  // Verifica la sesión antes de leer datos (redirige al login si no hay).
  await getCurrentUser();
  await io(); // "hoy" se calcula en cada request
  const today = todayInTimeZone(env.APP_TIME_ZONE);
  const stats = await getMembershipStats(today, env.APP_TIME_ZONE);

  const revenueDiff = stats.revenueThisMonthCents - stats.revenueLastMonthCents;
  const sign = revenueDiff > 0 ? "+" : revenueDiff < 0 ? "−" : "±";

  return (
    <>
      <StatTile
        label="Members with an active plan"
        value={String(stats.membersWithActiveMembership)}
        hint={`of ${stats.activeMembers} active members`}
        href="/memberships?view=active"
      />
      <StatTile
        label="Revenue this month"
        value={formatCents(stats.revenueThisMonthCents)}
        delta={{
          text: `${sign}${formatCents(Math.abs(revenueDiff))} vs ${formatMonth(stats.lastMonth)}`,
          direction: revenueDiff > 0 ? "up" : revenueDiff < 0 ? "down" : "flat",
          upIsGood: true,
        }}
      />
      <StatTile
        label="Ending this week"
        value={String(stats.endingThisWeek)}
        hint="Memberships not renewed yet"
        href="#renewals"
      />
    </>
  );
}

export function MembershipKpiTilesSkeleton() {
  return (
    <>
      <StatTileSkeleton />
      <StatTileSkeleton />
      <StatTileSkeleton />
    </>
  );
}
