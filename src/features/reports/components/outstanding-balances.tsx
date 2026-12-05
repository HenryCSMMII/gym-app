/**
 * Membresías con saldo pendiente (de cualquier mes), las más antiguas primero.
 * Server Component: lee la base. Va dentro de <Suspense>.
 */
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
import { fromIsoDate } from "@/lib/dates";
import { formatCents, formatDate } from "@/lib/format";

import { getOutstandingBalances } from "../service";

export async function OutstandingBalances() {
  await getCurrentUser();
  const balances = await getOutstandingBalances();
  const total = balances.reduce((sum, row) => sum + row.balanceCents, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Outstanding balances</CardTitle>
        <CardDescription>
          {balances.length === 0
            ? "Everyone is paid up."
            : `${formatCents(total)} due across ${balances.length} membership${balances.length === 1 ? "" : "s"}.`}
        </CardDescription>
      </CardHeader>
      {balances.length > 0 && (
        <CardContent className="overflow-x-auto">
          <Table aria-label="Outstanding balances">
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Started</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Due</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {balances.map((row) => (
                <TableRow key={row.membershipId}>
                  <TableCell>
                    <Link
                      href={`/members/${row.memberId}`}
                      className="font-medium hover:underline"
                    >
                      {row.memberName}
                    </Link>
                  </TableCell>
                  <TableCell>{row.planName}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(fromIsoDate(row.startDate))}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCents(row.priceCents)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCents(row.paidCents)}
                  </TableCell>
                  <TableCell className="text-right font-medium text-destructive tabular-nums">
                    {formatCents(row.balanceCents)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      )}
    </Card>
  );
}

export function OutstandingBalancesSkeleton() {
  return <Skeleton className="h-48 w-full" />;
}
