"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import {
  cancelMembershipAction,
  type CancelMembershipFormState,
} from "../actions";

const initialState: CancelMembershipFormState = { status: "idle" };

function CancelMembershipForm({
  membershipId,
  onSuccess,
}: {
  membershipId: string;
  onSuccess: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: CancelMembershipFormState, formData: FormData) => {
      const next = await cancelMembershipAction(membershipId, prev, formData);
      if (next.status === "success") {
        toast.success(next.message);
        onSuccess();
      }
      return next;
    },
    initialState,
  );
  const errors = state.fieldErrors?.reason?.map((message) => ({ message }));

  return (
    <form action={formAction} noValidate>
      {state.message && state.status === "error" && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {state.message}
        </p>
      )}
      <Field data-invalid={!!errors}>
        <FieldLabel htmlFor="cancel-reason">Reason</FieldLabel>
        <Input
          id="cancel-reason"
          name="reason"
          defaultValue={state.values?.reason ?? ""}
          placeholder="e.g. Wrong payment method recorded"
          aria-invalid={!!errors}
          autoFocus
        />
        <FieldError errors={errors} />
      </Field>
      <DialogFooter className="mt-6">
        <DialogClose render={<Button variant="outline" type="button" />}>
          Keep membership
        </DialogClose>
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? "Cancelling…" : "Cancel membership"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * "Cancel" de una membresía (solo el dueño). No se borra: queda en el
 * historial como cancelada, su pago se anula (recibo VOID) y se puede volver
 * a asignar con los datos correctos.
 */
export function CancelMembershipButton({
  membershipId,
  label,
}: {
  membershipId: string;
  /** "Monthly · Dec 1 – Dec 30" */
  label: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        className="text-destructive"
        onClick={() => setOpen(true)}
        aria-label={`Cancel ${label}`}
      >
        Cancel
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this membership?</DialogTitle>
            <DialogDescription>
              {label}. Use this when it was recorded by mistake: the membership
              stays in the history as cancelled, its payment is voided, and you
              can assign it again with the right details.
            </DialogDescription>
          </DialogHeader>
          <CancelMembershipForm
            membershipId={membershipId}
            onSuccess={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
