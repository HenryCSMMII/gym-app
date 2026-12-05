"use client";

import { PlusIcon, RefreshCwIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { PlanOption } from "../service";
import { MembershipForm, type MembershipFormDefaults } from "./membership-form";

type MembershipDialogButtonProps = {
  mode: "assign" | "renew";
  memberId: string;
  memberName: string;
  plans: PlanOption[];
  defaults: MembershipFormDefaults;
  /** Si se pasa, el botón se deshabilita y muestra el motivo. */
  disabledReason?: string;
};

/** Botón "Assign plan" / "Renew" que abre el formulario de membresía. */
export function MembershipDialogButton({
  mode,
  memberId,
  memberName,
  plans,
  defaults,
  disabledReason,
}: MembershipDialogButtonProps) {
  const [open, setOpen] = useState(false);
  const isRenew = mode === "renew";

  return (
    <>
      <Button
        size={isRenew ? "sm" : "default"}
        variant={isRenew ? "outline" : "default"}
        onClick={() => setOpen(true)}
        disabled={!!disabledReason}
        title={disabledReason}
      >
        {isRenew ? (
          <RefreshCwIcon data-icon="inline-start" />
        ) : (
          <PlusIcon data-icon="inline-start" />
        )}
        {isRenew ? "Renew" : "Assign plan"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {isRenew ? "Renew membership" : "Assign plan"}
            </DialogTitle>
            <DialogDescription>
              {isRenew
                ? `Continue ${memberName}'s membership: it starts right after the latest one ends, or today if it already ended.`
                : `Start a new membership for ${memberName}.`}
            </DialogDescription>
          </DialogHeader>
          <MembershipForm
            memberId={memberId}
            plans={plans}
            defaults={defaults}
            submitLabel={isRenew ? "Renew" : "Assign plan"}
            onSuccess={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
