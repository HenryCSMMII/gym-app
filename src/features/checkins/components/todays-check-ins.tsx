/**
 * Entradas de hoy (más reciente primero). Server Component: va en <Suspense>.
 */
import { io } from "next/cache";
import Link from "next/link";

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
import { todayInTimeZone } from "@/lib/dates";
import { env } from "@/lib/env";
import { formatTimeInTimeZone } from "@/lib/format";

import { getCheckInsOfDay } from "../service";

export async function TodaysCheckIns() {
  await getCurrentUser();
  await io();
  const today = todayInTimeZone(env.APP_TIME_ZONE);
  const checkIns = await getCheckInsOfDay(today, env.APP_TIME_ZONE);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Today&apos;s check-ins</CardTitle>
        <CardDescription>
          {checkIns.length === 0
            ? "Nobody has checked in yet today."
            : `${checkIns.length} ${checkIns.length === 1 ? "visit" : "visits"} so far.`}
        </CardDescription>
      </CardHeader>
      {checkIns.length > 0 && (
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Checked in by</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {checkIns.map((checkIn) => (
                <TableRow key={checkIn.id}>
                  <TableCell className="tabular-nums">
                    {formatTimeInTimeZone(
                      checkIn.checkedInAt,
                      env.APP_TIME_ZONE,
                    )}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/members/${checkIn.memberId}`}
                      className="font-medium hover:underline"
                    >
                      {checkIn.memberName}
                    </Link>
                  </TableCell>
                  <TableCell>{checkIn.recordedByName ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      )}
    </Card>
  );
}

export function TodaysCheckInsSkeleton() {
  return <Skeleton className="h-40 w-full" />;
}
