"use client";

import { useActionState } from "react";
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
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";

import { type PasswordFormState, resetUserPasswordAction } from "../actions";
import type { User } from "../service";

const initialState: PasswordFormState = { status: "idle" };

function ResetPasswordForm({
  user,
  onSuccess,
}: {
  user: User;
  onSuccess: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: PasswordFormState, formData: FormData) => {
      const next = await resetUserPasswordAction(user.id, prev, formData);
      if (next.status === "success") {
        toast.success(next.message);
        onSuccess();
      }
      return next;
    },
    initialState,
  );
  const errors = state.fieldErrors?.password?.map((message) => ({ message }));

  return (
    <form action={formAction} noValidate>
      {state.message && state.status === "error" && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {state.message}
        </p>
      )}
      <Field data-invalid={!!errors}>
        <FieldLabel htmlFor="reset-password">New password</FieldLabel>
        <Input
          id="reset-password"
          name="password"
          type="password"
          autoComplete="new-password"
          aria-invalid={!!errors}
          autoFocus
        />
        <FieldDescription>
          At least {MIN_PASSWORD_LENGTH} characters. {user.name} will be signed
          out on every device.
        </FieldDescription>
        <FieldError errors={errors} />
      </Field>
      <DialogFooter className="mt-6">
        <DialogClose render={<Button variant="outline" type="button" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Change password"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ResetPasswordDialog({
  user,
  open,
  onOpenChange,
}: {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password for {user.name}</DialogTitle>
          <DialogDescription>
            Use this when someone forgets their password.
          </DialogDescription>
        </DialogHeader>
        <ResetPasswordForm user={user} onSuccess={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
