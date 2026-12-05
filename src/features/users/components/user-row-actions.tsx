"use client";

import { MoreHorizontalIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ActionResult } from "@/lib/action-state";

import { setUserActiveAction, setUserRoleAction } from "../actions";
import type { User } from "../service";
import { ResetPasswordDialog } from "./reset-password-dialog";

function notify(result: ActionResult) {
  if (result.ok) toast.success(result.message);
  else toast.error(result.message);
}

/** Menú ⋯ de un usuario: rol, contraseña y activar/desactivar. */
export function UserRowActions({ user }: { user: User }) {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const otherRole = user.role === "owner" ? "staff" : "owner";

  function changeRole() {
    startTransition(async () => {
      notify(await setUserRoleAction(user.id, otherRole));
    });
  }

  function setActive(isActive: boolean) {
    startTransition(async () => {
      const result = await setUserActiveAction(user.id, isActive);
      notify(result);
      if (result.ok) setDeactivateOpen(false);
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${user.name}`}
              disabled={pending}
            />
          }
        >
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={changeRole}>
            {otherRole === "owner" ? "Make owner" : "Make staff"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setPasswordOpen(true)}>
            Change password
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {user.isActive ? (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDeactivateOpen(true)}
            >
              Deactivate
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => setActive(true)}>
              Reactivate
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ResetPasswordDialog
        user={user}
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
      />

      <AlertDialog open={deactivateOpen} onOpenChange={setDeactivateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {user.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will be signed out and won&apos;t be able to sign in until
              you reactivate them. Their history is kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={() => setActive(false)}
            >
              {pending ? "Deactivating…" : "Deactivate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
