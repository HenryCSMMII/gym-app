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

import { voidPaymentAction, type VoidPaymentFormState } from "../actions";

const initialState: VoidPaymentFormState = { status: "idle" };

function VoidPaymentForm({
  paymentId,
  onSuccess,
}: {
  paymentId: string;
  onSuccess: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: VoidPaymentFormState, formData: FormData) => {
      const next = await voidPaymentAction(paymentId, prev, formData);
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
        <FieldLabel htmlFor="void-reason">Reason</FieldLabel>
        <Input
          id="void-reason"
          name="reason"
          defaultValue={state.values?.reason ?? ""}
          placeholder="e.g. Recorded twice by mistake"
          aria-invalid={!!errors}
          autoFocus
        />
        <FieldError errors={errors} />
      </Field>
      <DialogFooter className="mt-6">
        <DialogClose render={<Button variant="outline" type="button" />}>
          Cancel
        </DialogClose>
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? "Voiding…" : "Void payment"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * "Void" de un pago (solo el dueño). El pago no se borra: deja de contar para
 * el saldo y su recibo queda marcado como anulado.
 */
export function VoidPaymentButton({
  paymentId,
  receiptNumber,
}: {
  paymentId: string;
  receiptNumber: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        className="text-destructive"
        onClick={() => setOpen(true)}
        aria-label={`Void receipt #${receiptNumber}`}
      >
        Void
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Void receipt #{receiptNumber}?</DialogTitle>
            <DialogDescription>
              The payment stops counting toward the balance and its receipt is
              marked as void. It is not deleted.
            </DialogDescription>
          </DialogHeader>
          <VoidPaymentForm
            paymentId={paymentId}
            onSuccess={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
