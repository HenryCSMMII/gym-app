/**
 * Resultados de la búsqueda en recepción: cada miembro con lo que necesita
 * saber quien está en la puerta (¿puede entrar?) y el botón para registrarlo.
 * Server Component: lee searchParams, "hoy" y la base. Va dentro de <Suspense>.
 */
import { io } from "next/cache";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { daysBetween, fromIsoDate, todayInTimeZone } from "@/lib/dates";
import { env } from "@/lib/env";
import { formatDate, formatTimeInTimeZone } from "@/lib/format";

import { checkInQuerySchema } from "../schemas";
import { type MemberAtDesk, searchMembersAtDesk } from "../service";
import { CheckInButton } from "./check-in-button";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function Status({ member, today }: { member: MemberAtDesk; today: string }) {
  if (!member.isActive) {
    return <Badge variant="outline">Inactive member</Badge>;
  }
  if (!member.currentMembership) {
    return <Badge variant="destructive">No active membership</Badge>;
  }
  const daysLeft = daysBetween(today, member.currentMembership.endDate);
  return (
    <span className="text-sm text-muted-foreground">
      {member.currentMembership.planName} · until{" "}
      {formatDate(fromIsoDate(member.currentMembership.endDate))}
      {daysLeft <= 7 && (
        <span className="ml-1 font-medium text-foreground">
          ({daysLeft === 0 ? "ends today" : `${daysLeft} days left`})
        </span>
      )}
    </span>
  );
}

function Action({ member }: { member: MemberAtDesk }) {
  if (member.checkedInTodayAt) {
    return (
      <Badge variant="secondary">
        Checked in at{" "}
        {formatTimeInTimeZone(member.checkedInTodayAt, env.APP_TIME_ZONE)}
      </Badge>
    );
  }
  if (!member.isActive || !member.currentMembership) {
    return (
      <Link
        href={`/members/${member.id}`}
        className="text-sm font-medium underline underline-offset-4"
      >
        Open member to renew
      </Link>
    );
  }
  return <CheckInButton memberId={member.id} memberName={member.name} />;
}

export async function CheckInResults({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await getCurrentUser();
  const { q } = checkInQuerySchema.parse(await searchParams);
  if (!q) {
    return (
      <p className="text-sm text-muted-foreground">
        Search for a member to check them in.
      </p>
    );
  }

  await io(); // "hoy" se calcula en cada request
  const today = todayInTimeZone(env.APP_TIME_ZONE);
  const members = await searchMembersAtDesk(q, today, env.APP_TIME_ZONE);

  if (members.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No members match &ldquo;{q}&rdquo;.
      </p>
    );
  }

  return (
    <ul aria-label="Search results" className="divide-y rounded-lg border">
      {members.map((member) => (
        <li
          key={member.id}
          aria-label={member.name}
          className="flex flex-wrap items-center justify-between gap-3 p-3"
        >
          <div className="min-w-0 space-y-1">
            <Link
              href={`/members/${member.id}`}
              className="font-medium hover:underline"
            >
              {member.name}
            </Link>
            <p className="truncate text-xs text-muted-foreground">
              {member.email}
            </p>
            <Status member={member} today={today} />
          </div>
          <Action member={member} />
        </li>
      ))}
    </ul>
  );
}

export function CheckInResultsSkeleton() {
  return <Skeleton className="h-32 w-full" />;
}
