/**
 * Ficha de un miembro: datos de contacto e historial de membresías.
 * Server Component. Debe renderizarse dentro de <Suspense> (lee params y BD).
 */
import { ArrowLeftIcon, MailIcon, PhoneIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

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
import { env } from "@/lib/env";
import { formatDate, formatDayInTimeZone } from "@/lib/format";

import { memberIdSchema } from "../schemas";
import { getMemberWithMemberships } from "../service";
import { MemberActionsMenu } from "./member-actions-menu";
import { MemberStatusBadge } from "./member-status-badge";

export async function MemberDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = memberIdSchema.safeParse((await params).id);
  if (!id.success) notFound();

  const result = await getMemberWithMemberships(id.data);
  if (!result.ok) notFound();

  const { member, memberships } = result.data;
  const fullName = `${member.firstName} ${member.lastName}`;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              {fullName}
            </h1>
            <MemberStatusBadge status={member.status} />
          </div>
          <p className="text-muted-foreground">
            Member since{" "}
            {formatDayInTimeZone(member.createdAt, env.APP_TIME_ZONE)}
          </p>
        </div>
        <MemberActionsMenu member={member} redirectAfterDelete="/members" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Contact</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="flex items-center gap-2">
              <MailIcon
                className="size-4 text-muted-foreground"
                aria-label="Email"
              />
              <a href={`mailto:${member.email}`} className="hover:underline">
                {member.email}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <PhoneIcon
                className="size-4 text-muted-foreground"
                aria-label="Phone"
              />
              {member.phone ?? (
                <span className="text-muted-foreground">No phone</span>
              )}
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Membership history</CardTitle>
            <CardDescription>
              {memberships.length === 0
                ? "This member has no memberships yet."
                : `${memberships.length} membership${memberships.length === 1 ? "" : "s"}, most recent first.`}
            </CardDescription>
          </CardHeader>
          {memberships.length > 0 && (
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>End</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {memberships.map((membership) => (
                    <TableRow key={membership.id}>
                      <TableCell className="font-medium">
                        {membership.planName}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatDate(membership.startDate)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatDate(membership.endDate)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}

export function MemberDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-36" />
        <Skeleton className="h-36 lg:col-span-2" />
      </div>
    </div>
  );
}

export function BackToMembersLink() {
  return (
    <Link
      href="/members"
      className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-4" aria-hidden />
      Members
    </Link>
  );
}
