import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";

import { SignOutButton } from "./sign-out-button";

const roleLabels = { owner: "Owner", staff: "Staff" } as const;

/**
 * Usuario conectado y botón para cerrar sesión. Lee la sesión: va dentro de
 * <Suspense fallback={<UserMenuSkeleton />}>. Si no hay sesión, redirige al login.
 */
export async function UserMenu() {
  const user = await getCurrentUser();
  return (
    <div className="space-y-2 border-t pt-4">
      <div className="px-2">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {roleLabels[user.role]} · {user.email}
        </p>
      </div>
      <SignOutButton />
    </div>
  );
}

export function UserMenuSkeleton() {
  return (
    <div className="space-y-2 border-t pt-4">
      <div className="space-y-1 px-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-36" />
      </div>
      <Skeleton className="h-7 w-full" />
    </div>
  );
}
