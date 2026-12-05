"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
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
import { fromIsoDate, isIsoDate } from "@/lib/dates";
import { centsToDecimalString, formatCents, formatDate } from "@/lib/format";
import { PAYMENT_METHODS, paymentMethodLabels } from "@/lib/payment-methods";

import { assignMembershipAction, type MembershipFormState } from "../actions";
import type { PlanOption } from "../service";
import { endDateFor } from "../rules";
import type { MembershipFormField } from "../schemas";

const initialState: MembershipFormState = { status: "idle" };

export type MembershipFormDefaults = { planId?: string; startDate: string };

type MembershipFormProps = {
  memberId: string;
  plans: PlanOption[];
  defaults: MembershipFormDefaults;
  submitLabel: string;
  onSuccess: () => void;
};

export function MembershipForm({
  memberId,
  plans,
  defaults,
  submitLabel,
  onSuccess,
}: MembershipFormProps) {
  const initialPlan =
    plans.find((plan) => plan.id === defaults.planId) ?? plans[0];

  // Campos controlados: al cambiar de plan se propone su precio; lo que se
  // paga ahora sigue al precio hasta que se edite a mano; la fecha de fin y
  // el saldo se calculan en vivo.
  const [planId, setPlanId] = useState(initialPlan?.id ?? "");
  const [startDate, setStartDate] = useState(defaults.startDate);
  const initialPrice = initialPlan
    ? centsToDecimalString(initialPlan.priceCents)
    : "";
  const [price, setPrice] = useState(initialPrice);
  const [amountPaid, setAmountPaid] = useState(initialPrice);
  const [amountEdited, setAmountEdited] = useState(false);

  const [state, formAction, pending] = useActionState(
    async (prev: MembershipFormState, formData: FormData) => {
      const next = await assignMembershipAction(memberId, prev, formData);
      if (next.status === "success") {
        toast.success(next.message);
        onSuccess();
      }
      return next;
    },
    initialState,
  );

  if (plans.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        There are no active plans to assign.{" "}
        <Link href="/plans" className="underline underline-offset-4">
          Create or activate a plan
        </Link>{" "}
        first.
      </p>
    );
  }

  const selectedPlan = plans.find((plan) => plan.id === planId);
  const endDate =
    selectedPlan && isIsoDate(startDate)
      ? endDateFor(startDate, selectedPlan.durationDays)
      : null;
  const errorsOf = (field: MembershipFormField) =>
    state.fieldErrors?.[field]?.map((message) => ({ message }));

  function onPriceChange(value: string) {
    setPrice(value);
    if (!amountEdited) setAmountPaid(value);
  }

  function onPlanChange(id: string) {
    setPlanId(id);
    const plan = plans.find((p) => p.id === id);
    if (plan) onPriceChange(centsToDecimalString(plan.priceCents));
  }

  const balanceCents = balancePreview(price, amountPaid);

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        {state.message && state.status === "error" && (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        )}

        <Field data-invalid={!!errorsOf("planId")}>
          <FieldLabel htmlFor="membership-plan">Plan</FieldLabel>
          <NativeSelect
            id="membership-plan"
            name="planId"
            value={planId}
            onChange={(event) => onPlanChange(event.target.value)}
            aria-invalid={!!errorsOf("planId")}
          >
            {plans.map((plan) => (
              <NativeSelectOption key={plan.id} value={plan.id}>
                {plan.name} · {formatCents(plan.priceCents)} ·{" "}
                {plan.durationDays} days
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError errors={errorsOf("planId")} />
        </Field>

        <Field data-invalid={!!errorsOf("startDate")}>
          <FieldLabel htmlFor="membership-start">Start date</FieldLabel>
          <Input
            id="membership-start"
            name="startDate"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            aria-invalid={!!errorsOf("startDate")}
          />
          <FieldDescription aria-live="polite">
            {endDate
              ? `Ends on ${formatDate(fromIsoDate(endDate))} (inclusive).`
              : "Choose a start date."}
          </FieldDescription>
          <FieldError errors={errorsOf("startDate")} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errorsOf("price")}>
            <FieldLabel htmlFor="membership-price">Price (USD)</FieldLabel>
            <Input
              id="membership-price"
              name="price"
              inputMode="decimal"
              value={price}
              onChange={(event) => onPriceChange(event.target.value)}
              aria-invalid={!!errorsOf("price")}
            />
            <FieldDescription>
              Defaults to the plan price. Adjust it for discounts.
            </FieldDescription>
            <FieldError errors={errorsOf("price")} />
          </Field>

          <Field data-invalid={!!errorsOf("amountPaid")}>
            <FieldLabel htmlFor="membership-amount-paid">
              Paid now (USD)
            </FieldLabel>
            <Input
              id="membership-amount-paid"
              name="amountPaid"
              inputMode="decimal"
              value={amountPaid}
              onChange={(event) => {
                setAmountEdited(true);
                setAmountPaid(event.target.value);
              }}
              aria-invalid={!!errorsOf("amountPaid")}
            />
            <FieldDescription aria-live="polite">
              {balanceCents === null
                ? "Enter 0 if they'll pay later."
                : balanceCents < 0
                  ? "That's more than the price."
                  : balanceCents > 0
                    ? `Balance due: ${formatCents(balanceCents)}`
                    : "Paid in full."}
            </FieldDescription>
            <FieldError errors={errorsOf("amountPaid")} />
          </Field>
        </div>

        <Field data-invalid={!!errorsOf("method")}>
          <FieldLabel htmlFor="membership-method">Payment method</FieldLabel>
          <NativeSelect
            id="membership-method"
            name="method"
            defaultValue={state.values?.method ?? "CASH"}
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
      </FieldGroup>

      <DialogFooter className="mt-6">
        <DialogClose render={<Button variant="outline" type="button" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

const AMOUNT = /^\d{1,6}(\.\d{1,2})?$/;

/** Saldo que quedaría (en centavos), o null si algún monto no es válido aún. */
function balancePreview(price: string, paid: string): number | null {
  if (!AMOUNT.test(price.trim()) || !AMOUNT.test(paid.trim())) return null;
  const toCents = (value: string) => Math.round(Number(value.trim()) * 100);
  return toCents(price) - toCents(paid);
}
