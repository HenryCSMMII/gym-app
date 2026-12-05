"use client";

import { MoreHorizontalIcon } from "lucide-react";
import { useRouter } from "next/navigation";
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

import { deleteMemberAction, setMemberStatusAction } from "../actions";
import type { Member } from "../service";
import { MemberFormDialog } from "./member-form-dialog";

type MemberActionsMenuProps = {
  member: Member;
  /** Adónde ir tras borrar (p. ej. desde la ficha, que deja de existir). */
  redirectAfterDelete?: string;
  /** Solo el dueño puede borrar (la action lo vuelve a comprobar). */
  canDelete: boolean;
};

/** Menú ⋯ con Editar, Desactivar/Reactivar y Borrar. Se usa en la lista y en la ficha. */
export function MemberActionsMenu({
  member,
  redirectAfterDelete,
  canDelete,
}: MemberActionsMenuProps) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const fullName = `${member.firstName} ${member.lastName}`;
  const isActive = member.status === "ACTIVE";
  const hasMemberships = member.membershipCount > 0;

  function toggleStatus() {
    startTransition(async () => {
      const result = await setMemberStatusAction(
        member.id,
        isActive ? "INACTIVE" : "ACTIVE",
      );
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  function confirmDelete() {
    startTransition(async () => {
      const result = await deleteMemberAction(member.id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setDeleteOpen(false);
      if (redirectAfterDelete) router.push(redirectAfterDelete);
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
              aria-label={`Actions for ${fullName}`}
              disabled={pending}
            />
          }
        >
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={toggleStatus}>
            {isActive ? "Deactivate" : "Reactivate"}
          </DropdownMenuItem>
          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={hasMemberships}
                onClick={() => setDeleteOpen(true)}
              >
                {hasMemberships ? "Delete (has memberships)" : "Delete"}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <MemberFormDialog
        member={member}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {fullName}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the member. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={confirmDelete}
            >
              {pending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
