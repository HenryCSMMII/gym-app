/**
 * Tabla de usuarios. Server Component: solo el dueño la ve; a cualquier otro
 * rol le muestra un aviso sin datos. Debe renderizarse dentro de <Suspense>.
 */
import { ShieldAlertIcon } from "lucide-react";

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
import { env } from "@/lib/env";
import { formatDayInTimeZone } from "@/lib/format";
import { cn } from "@/lib/utils";

import { listUsers } from "../service";
import { UserRowActions } from "./user-row-actions";

const roleLabels = { owner: "Owner", staff: "Staff" } as const;

function UsersTableShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Added</TableHead>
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

export async function UsersTable() {
  const currentUser = await getCurrentUser();
  if (!can(currentUser.role, "users:manage")) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-12 text-center">
        <ShieldAlertIcon className="size-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">Only owners can manage users</p>
        <p className="text-sm text-muted-foreground">
          Ask the gym owner if you need access for someone.
        </p>
      </div>
    );
  }

  const users = await listUsers();

  return (
    <UsersTableShell>
      {users.map((user) => {
        const isYou = user.id === currentUser.id;
        return (
          <TableRow
            key={user.id}
            className={cn(!user.isActive && "text-muted-foreground")}
          >
            <TableCell className="pl-4 font-medium">
              {user.name}
              {isYou && (
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  (you)
                </span>
              )}
            </TableCell>
            <TableCell>{user.email}</TableCell>
            <TableCell>{roleLabels[user.role]}</TableCell>
            <TableCell>
              <Badge variant={user.isActive ? "default" : "outline"}>
                {user.isActive ? "Active" : "Deactivated"}
              </Badge>
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {formatDayInTimeZone(user.createdAt, env.APP_TIME_ZONE)}
            </TableCell>
            <TableCell>
              {/* Tu propia cuenta no se edita aquí (no puedes quitarte el
                  acceso por error). */}
              {!isYou && <UserRowActions user={user} />}
            </TableCell>
          </TableRow>
        );
      })}
    </UsersTableShell>
  );
}

export function UsersTableSkeleton() {
  return (
    <UsersTableShell>
      {Array.from({ length: 3 }, (_, i) => (
        <TableRow key={i}>
          <TableCell className="pl-4">
            <Skeleton className="h-4 w-32" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-40" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-14" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-16" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-24" />
          </TableCell>
          <TableCell />
        </TableRow>
      ))}
    </UsersTableShell>
  );
}
