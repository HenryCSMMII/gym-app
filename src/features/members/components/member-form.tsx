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

import {
  createMemberAction,
  type MemberFormState,
  updateMemberAction,
} from "../actions";
import type { MemberFormField } from "../schemas";
import type { Member } from "../service";

const initialState: MemberFormState = { status: "idle" };

type MemberFormProps = {
  /** Si se pasa, el formulario edita ese miembro; si no, crea uno nuevo. */
  member?: Member;
  onSuccess: () => void;
};

export function MemberForm({ member, onSuccess }: MemberFormProps) {
  const action = member
    ? updateMemberAction.bind(null, member.id)
    : createMemberAction;

  const [state, formAction, pending] = useActionState(
    async (prev: MemberFormState, formData: FormData) => {
      const next = await action(prev, formData);
      if (next.status === "success") {
        toast.success(next.message);
        onSuccess();
      }
      return next;
    },
    initialState,
  );

  const defaults: Record<MemberFormField, string> = {
    firstName: member?.firstName ?? "",
    lastName: member?.lastName ?? "",
    email: member?.email ?? "",
    phone: member?.phone ?? "",
  };
  const valueOf = (field: MemberFormField) =>
    state.values?.[field] ?? defaults[field];
  const errorsOf = (field: MemberFormField) =>
    state.fieldErrors?.[field]?.map((message) => ({ message }));

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        {state.message && state.status === "error" && (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errorsOf("firstName")}>
            <FieldLabel htmlFor="member-first-name">First name</FieldLabel>
            <Input
              id="member-first-name"
              name="firstName"
              autoComplete="off"
              defaultValue={valueOf("firstName")}
              aria-invalid={!!errorsOf("firstName")}
              autoFocus
            />
            <FieldError errors={errorsOf("firstName")} />
          </Field>

          <Field data-invalid={!!errorsOf("lastName")}>
            <FieldLabel htmlFor="member-last-name">Last name</FieldLabel>
            <Input
              id="member-last-name"
              name="lastName"
              autoComplete="off"
              defaultValue={valueOf("lastName")}
              aria-invalid={!!errorsOf("lastName")}
            />
            <FieldError errors={errorsOf("lastName")} />
          </Field>
        </div>

        <Field data-invalid={!!errorsOf("email")}>
          <FieldLabel htmlFor="member-email">Email</FieldLabel>
          <Input
            id="member-email"
            name="email"
            type="email"
            autoComplete="off"
            defaultValue={valueOf("email")}
            aria-invalid={!!errorsOf("email")}
          />
          <FieldError errors={errorsOf("email")} />
        </Field>

        <Field data-invalid={!!errorsOf("phone")}>
          <FieldLabel htmlFor="member-phone">Phone</FieldLabel>
          <Input
            id="member-phone"
            name="phone"
            type="tel"
            autoComplete="off"
            defaultValue={valueOf("phone")}
            placeholder="+1 555 123 4567"
            aria-invalid={!!errorsOf("phone")}
          />
          <FieldDescription>Optional.</FieldDescription>
          <FieldError errors={errorsOf("phone")} />
        </Field>
      </FieldGroup>

      <DialogFooter className="mt-6">
        <DialogClose render={<Button variant="outline" type="button" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : member ? "Save changes" : "Add member"}
        </Button>
      </DialogFooter>
    </form>
  );
}
