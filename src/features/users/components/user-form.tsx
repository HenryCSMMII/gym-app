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
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";

import { createUserAction, type UserFormState } from "../actions";
import type { UserFormField } from "../schemas";

const initialState: UserFormState = { status: "idle" };

const defaults: Record<UserFormField, string> = {
  name: "",
  email: "",
  role: "staff",
  password: "",
};

/** Alta de un usuario. El dueño elige una contraseña inicial y se la comunica. */
export function UserForm({ onSuccess }: { onSuccess: () => void }) {
  const [state, formAction, pending] = useActionState(
    async (prev: UserFormState, formData: FormData) => {
      const next = await createUserAction(prev, formData);
      if (next.status === "success") {
        toast.success(next.message);
        onSuccess();
      }
      return next;
    },
    initialState,
  );

  const valueOf = (field: UserFormField) =>
    state.values?.[field] ?? defaults[field];
  const errorsOf = (field: UserFormField) =>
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
          <FieldLabel htmlFor="user-name">Name</FieldLabel>
          <Input
            id="user-name"
            name="name"
            defaultValue={valueOf("name")}
            aria-invalid={!!errorsOf("name")}
            autoFocus
          />
          <FieldError errors={errorsOf("name")} />
        </Field>

        <Field data-invalid={!!errorsOf("email")}>
          <FieldLabel htmlFor="user-email">Email</FieldLabel>
          <Input
            id="user-email"
            name="email"
            type="email"
            autoComplete="off"
            defaultValue={valueOf("email")}
            aria-invalid={!!errorsOf("email")}
          />
          <FieldError errors={errorsOf("email")} />
        </Field>

        <Field data-invalid={!!errorsOf("role")}>
          <FieldLabel htmlFor="user-role">Role</FieldLabel>
          <NativeSelect
            id="user-role"
            name="role"
            defaultValue={valueOf("role")}
            aria-invalid={!!errorsOf("role")}
          >
            <NativeSelectOption value="staff">Staff</NativeSelectOption>
            <NativeSelectOption value="owner">Owner</NativeSelectOption>
          </NativeSelect>
          <FieldDescription>
            Staff manage members and memberships. Owners can also manage plans,
            delete records and manage users.
          </FieldDescription>
          <FieldError errors={errorsOf("role")} />
        </Field>

        <Field data-invalid={!!errorsOf("password")}>
          <FieldLabel htmlFor="user-password">Initial password</FieldLabel>
          <Input
            id="user-password"
            name="password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errorsOf("password")}
          />
          <FieldDescription>
            At least {MIN_PASSWORD_LENGTH} characters. Share it with the person
            privately.
          </FieldDescription>
          <FieldError errors={errorsOf("password")} />
        </Field>
      </FieldGroup>

      <DialogFooter className="mt-6">
        <DialogClose render={<Button variant="outline" type="button" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create user"}
        </Button>
      </DialogFooter>
    </form>
  );
}
