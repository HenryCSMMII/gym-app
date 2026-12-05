"use client";

import { useActionState } from "react";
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
import { centsToDecimalString } from "@/lib/format";

import {
  createPlanAction,
  type PlanFormState,
  updatePlanAction,
} from "../actions";
import type { PlanFormField } from "../schemas";
import type { Plan } from "../service";

const initialState: PlanFormState = { status: "idle" };

type PlanFormProps = {
  /** Si se pasa, el formulario edita ese plan; si no, crea uno nuevo. */
  plan?: Plan;
  onSuccess: () => void;
};

export function PlanForm({ plan, onSuccess }: PlanFormProps) {
  const action = plan ? updatePlanAction.bind(null, plan.id) : createPlanAction;

  const [state, formAction, pending] = useActionState(
    async (prev: PlanFormState, formData: FormData) => {
      const next = await action(prev, formData);
      if (next.status === "success") {
        toast.success(next.message);
        onSuccess();
      }
      return next;
    },
    initialState,
  );

  const defaults: Record<PlanFormField, string> = {
    name: plan?.name ?? "",
    price: plan ? centsToDecimalString(plan.priceCents) : "",
    durationDays: plan ? String(plan.durationDays) : "30",
  };
  const valueOf = (field: PlanFormField) =>
    state.values?.[field] ?? defaults[field];
  const errorsOf = (field: PlanFormField) =>
    state.fieldErrors?.[field]?.map((message) => ({ message }));

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        {state.message && state.status === "error" && (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        )}

        <Field data-invalid={!!errorsOf("name")}>
          <FieldLabel htmlFor="plan-name">Name</FieldLabel>
          <Input
            id="plan-name"
            name="name"
            defaultValue={valueOf("name")}
            placeholder="Monthly"
            aria-invalid={!!errorsOf("name")}
            autoFocus
          />
          <FieldError errors={errorsOf("name")} />
        </Field>

        <Field data-invalid={!!errorsOf("price")}>
          <FieldLabel htmlFor="plan-price">Price (USD)</FieldLabel>
          <Input
            id="plan-price"
            name="price"
            inputMode="decimal"
            defaultValue={valueOf("price")}
            placeholder="35.00"
            aria-invalid={!!errorsOf("price")}
          />
          <FieldError errors={errorsOf("price")} />
        </Field>

        <Field data-invalid={!!errorsOf("durationDays")}>
          <FieldLabel htmlFor="plan-duration">Duration (days)</FieldLabel>
          <Input
            id="plan-duration"
            name="durationDays"
            type="number"
            min={1}
            max={3650}
            defaultValue={valueOf("durationDays")}
            aria-invalid={!!errorsOf("durationDays")}
          />
          <FieldDescription>
            How long a membership on this plan lasts.
          </FieldDescription>
          <FieldError errors={errorsOf("durationDays")} />
        </Field>
      </FieldGroup>

      <DialogFooter className="mt-6">
        <DialogClose render={<Button variant="outline" type="button" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : plan ? "Save changes" : "Create plan"}
        </Button>
      </DialogFooter>
    </form>
  );
}
