"use client";

import { BanknoteIcon } from "lucide-react";
import Link from "next/link";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { centsToDecimalString, formatCents } from "@/lib/format";
import { PAYMENT_METHODS, paymentMethodLabels } from "@/lib/payment-methods";

import { type PaymentFormState, recordPaymentAction } from "../actions";
import type { PaymentFormField } from "../schemas";

const initialState: PaymentFormState = { status: "idle" };

type Props = {
  membershipId: string;
  /** "Monthly · Dec 1 – Dec 30", para el título del diálogo. */
  membershipLabel: string;
  balanceCents: number;
};

function RecordPaymentForm({
  membershipId,
  balanceCents,
  onSuccess,
}: Omit<Props, "membershipLabel"> & { onSuccess: () => void }) {
  const [state, formAction, pending] = useActionState(
    async (prev: PaymentFormState, formData: FormData) => {
      const next = await recordPaymentAction(membershipId, prev, formData);
      if (next.status === "success") {
        toast.success(next.message, {
          action: next.paymentId ? (
            <Link
              href={`/payments/${next.paymentId}/receipt`}
              className="font-medium underline underline-offset-4"
            >
              View receipt
            </Link>
          ) : undefined,
        });
        onSuccess();
      }
      return next;
    },
    initialState,
  );

  const defaults: Record<PaymentFormField, string> = {
    amount: centsToDecimalString(balanceCents),
    method: "CASH",
    note: "",
  };
  const valueOf = (field: PaymentFormField) =>
    state.values?.[field] ?? defaults[field];
  const errorsOf = (field: PaymentFormField) =>
    state.fieldErrors?.[field]?.map((message) => ({ message }));

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        {state.message && state.status === "error" && (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        )}

        <Field data-invalid={!!errorsOf("amount")}>
          <FieldLabel htmlFor="payment-amount">Amount (USD)</FieldLabel>
          <Input
            id="payment-amount"
            name="amount"
            inputMode="decimal"
            defaultValue={valueOf("amount")}
            aria-invalid={!!errorsOf("amount")}
            autoFocus
          />
          <FieldDescription>
            Balance due: {formatCents(balanceCents)}. Enter less for a partial
            payment.
          </FieldDescription>
          <FieldError errors={errorsOf("amount")} />
        </Field>

        <Field data-invalid={!!errorsOf("method")}>
          <FieldLabel htmlFor="payment-method">Payment method</FieldLabel>
          <NativeSelect
            id="payment-method"
            name="method"
            defaultValue={valueOf("method")}
            aria-invalid={!!errorsOf("method")}
          >
            {PAYMENT_METHODS.map((method) => (
              <NativeSelectOption key={method} value={method}>
                {paymentMethodLabels[method]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError errors={errorsOf("method")} />
        </Field>

        <Field data-invalid={!!errorsOf("note")}>
          <FieldLabel htmlFor="payment-note">Note (optional)</FieldLabel>
          <Input
            id="payment-note"
            name="note"
            defaultValue={valueOf("note")}
            placeholder="e.g. transfer reference"
            aria-invalid={!!errorsOf("note")}
          />
          <FieldError errors={errorsOf("note")} />
        </Field>
      </FieldGroup>

      <DialogFooter className="mt-6">
        <DialogClose render={<Button variant="outline" type="button" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Record payment"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Botón "Record payment" de una membresía con saldo, con su diálogo. */
export function RecordPaymentButton({
  membershipId,
  membershipLabel,
  balanceCents,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <BanknoteIcon data-icon="inline-start" />
        Record payment
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>{membershipLabel}</DialogDescription>
          </DialogHeader>
          <RecordPaymentForm
            membershipId={membershipId}
            balanceCents={balanceCents}
            onSuccess={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
