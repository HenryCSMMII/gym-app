/**
 * Tabla de planes. Server Component: lee los datos en el servidor (vía el
 * service) y solo envía al navegador el HTML y los menús de acciones.
 * Debe renderizarse dentro de <Suspense> (lee de la base en cada request).
 */
import { DumbbellIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { formatCents, formatDays } from "@/lib/format";
import { cn } from "@/lib/utils";

import { listPlans } from "../service";
import { PlanRowActions } from "./plan-row-actions";

function PlansTableShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Name</TableHead>
            <TableHead className="text-right">Price</TableHead>
            <TableHead className="text-right">Duration</TableHead>
            <TableHead className="text-right">Memberships</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-12">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  );
}

export async function PlansTable() {
  // Verifica la sesión antes de leer datos (redirige al login si no hay).
  const user = await getCurrentUser();
  const canManage = can(user.role, "plans:manage");
  const plans = await listPlans();

  if (plans.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-12 text-center">
        <DumbbellIcon className="size-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">No plans yet</p>
        <p className="text-sm text-muted-foreground">
          Create your first plan to start adding memberships.
        </p>
      </div>
    );
  }

  return (
    <PlansTableShell>
      {plans.map((plan) => (
        <TableRow
          key={plan.id}
          className={cn(!plan.isActive && "text-muted-foreground")}
        >
          <TableCell className="pl-4 font-medium">{plan.name}</TableCell>
          <TableCell className="text-right tabular-nums">
            {formatCents(plan.priceCents)}
          </TableCell>
          <TableCell className="text-right tabular-nums">
            {formatDays(plan.durationDays)}
          </TableCell>
          <TableCell className="text-right tabular-nums">
            {plan.membershipCount}
          </TableCell>
          <TableCell>
            <Badge variant={plan.isActive ? "default" : "outline"}>
              {plan.isActive ? "Active" : "Inactive"}
            </Badge>
          </TableCell>
          <TableCell>{canManage && <PlanRowActions plan={plan} />}</TableCell>
        </TableRow>
      ))}
    </PlansTableShell>
  );
}

export function PlansTableSkeleton() {
  return (
    <PlansTableShell>
      {Array.from({ length: 3 }, (_, i) => (
        <TableRow key={i}>
          {Array.from({ length: 6 }, (_, j) => (
            <TableCell key={j} className={j === 0 ? "pl-4" : undefined}>
              <Skeleton className="h-5 w-full" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </PlansTableShell>
  );
}
