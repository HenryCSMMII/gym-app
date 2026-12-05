"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { Plan } from "../service";
import { PlanForm } from "./plan-form";

type PlanFormDialogProps = {
  plan?: Plan;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Diálogo controlado para crear o editar un plan. El formulario se monta al
 * abrir y se desmonta al cerrar, así que siempre empieza limpio.
 */
export function PlanFormDialog({
  plan,
  open,
  onOpenChange,
}: PlanFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{plan ? "Edit plan" : "New plan"}</DialogTitle>
          <DialogDescription>
            {plan
              ? "Changes apply to new memberships. Existing memberships keep their dates."
              : "Add a membership plan that members can sign up for."}
          </DialogDescription>
        </DialogHeader>
        <PlanForm plan={plan} onSuccess={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
