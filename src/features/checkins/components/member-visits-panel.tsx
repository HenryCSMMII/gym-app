/**
 * Visitas de un miembro (en su ficha): cuántas lleva en el mes y las últimas.
 * Server Component: lee params, "hoy" y la base. Va dentro de <Suspense>.
 */
import { io } from "next/cache";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { todayInTimeZone } from "@/lib/dates";
import { env } from "@/lib/env";
import { formatDayInTimeZone, formatTimeInTimeZone } from "@/lib/format";

import { memberIdSchema } from "../schemas";
import { getMemberVisits, RECENT_VISITS } from "../service";

export async function MemberVisitsPanel({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await getCurrentUser();
  const id = memberIdSchema.safeParse((await params).id);
  if (!id.success) return null;

  await io();
  const today = todayInTimeZone(env.APP_TIME_ZONE);
  const { recent, countSince } = await getMemberVisits(
    id.data,
    today,
    env.APP_TIME_ZONE,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Visits</CardTitle>
        <CardDescription>
          {countSince === 0
            ? "No visits this month."
            : `${countSince} ${countSince === 1 ? "visit" : "visits"} this month.`}
        </CardDescription>
      </CardHeader>
      {recent.length > 0 && (
        <CardContent>
          <p className="mb-2 text-xs text-muted-foreground">
            Last {Math.min(recent.length, RECENT_VISITS)}
          </p>
          <ul aria-label="Recent visits" className="space-y-1 text-sm">
            {recent.map((at) => (
              <li key={at.toISOString()} className="flex justify-between">
                <span>{formatDayInTimeZone(at, env.APP_TIME_ZONE)}</span>
                <span className="text-muted-foreground tabular-nums">
                  {formatTimeInTimeZone(at, env.APP_TIME_ZONE)}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  );
}

export function MemberVisitsPanelSkeleton() {
  return <Skeleton className="h-32 w-full" />;
}
