"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { Member } from "../service";
import { MemberForm } from "./member-form";

type MemberFormDialogProps = {
  member?: Member;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Diálogo controlado para crear o editar un miembro. */
export function MemberFormDialog({
  member,
  open,
  onOpenChange,
}: MemberFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{member ? "Edit member" : "Add member"}</DialogTitle>
          <DialogDescription>
            {member
              ? "Update this member's contact details."
              : "Register a new gym member. You can assign a plan afterwards."}
          </DialogDescription>
        </DialogHeader>
        <MemberForm member={member} onSuccess={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
