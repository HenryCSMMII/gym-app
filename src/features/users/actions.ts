"use server";

/**
 * CAPA: actions. Administración de usuarios: solo el dueño ("users:manage").
 * Cada función exportada es un endpoint POST público: primero se autoriza
 * (sesión + permiso del rol) y después se valida TODO.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  type ActionResult,
  fieldErrorsOf,
  type FormState,
  formDataToObject,
} from "@/lib/action-state";
import { authorize } from "@/lib/auth/session";

import {
  type PasswordFormField,
  passwordFormSchema,
  roleSchema,
  type UserFormField,
  userFormSchema,
  userIdSchema,
} from "./schemas";
import * as service from "./service";
import type { UserError } from "./service";

export type UserFormState = FormState<UserFormField>;
export type PasswordFormState = FormState<PasswordFormField>;

const USERS_PATH = "/users";

const errorMessages: Record<UserError, string> = {
  NOT_FOUND: "This user no longer exists.",
  EMAIL_TAKEN: "Another user already uses this email.",
  SELF: "You can't change your own account here.",
  LAST_OWNER:
    "The gym needs at least one active owner. Make someone else an owner first.",
};

const roleLabels = { owner: "an owner", staff: "staff" } as const;

export async function createUserAction(
  _prev: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  const values = formDataToObject(formData);
  // La contraseña nunca se devuelve al formulario.
  const safeValues = { ...values };
  delete safeValues.password;
  const auth = await authorize("users:manage");
  if (!auth.ok) {
    return { status: "error", message: auth.message, values: safeValues };
  }

  const parsed = userFormSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf<UserFormField>(parsed.error),
      values: safeValues,
    };
  }

  const result = await service.createUser(auth.user.id, parsed.data);
  if (!result.ok) {
    return result.error === "EMAIL_TAKEN"
      ? {
          status: "error",
          fieldErrors: { email: [errorMessages.EMAIL_TAKEN] },
          values: safeValues,
        }
      : {
          status: "error",
          message: errorMessages[result.error],
          values: safeValues,
        };
  }

  revalidatePath(USERS_PATH);
  return {
    status: "success",
    message: `${result.data.name} can now sign in as ${roleLabels[result.data.role]}.`,
  };
}

export async function setUserRoleAction(
  userId: string,
  role: string,
): Promise<ActionResult> {
  const auth = await authorize("users:manage");
  if (!auth.ok) return { ok: false, message: auth.message };

  const input = z
    .object({ id: userIdSchema, role: roleSchema })
    .safeParse({ id: userId, role });
  if (!input.success) return { ok: false, message: "Invalid request." };

  const result = await service.setUserRole(
    auth.user.id,
    input.data.id,
    input.data.role,
  );
  if (!result.ok) return { ok: false, message: errorMessages[result.error] };

  revalidatePath(USERS_PATH);
  return {
    ok: true,
    message: `${result.data.name} is now ${roleLabels[result.data.role]}.`,
  };
}

export async function setUserActiveAction(
  userId: string,
  isActive: boolean,
): Promise<ActionResult> {
  const auth = await authorize("users:manage");
  if (!auth.ok) return { ok: false, message: auth.message };

  const input = z
    .object({ id: userIdSchema, isActive: z.boolean() })
    .safeParse({ id: userId, isActive });
  if (!input.success) return { ok: false, message: "Invalid request." };

  const result = await service.setUserActive(
    auth.user.id,
    input.data.id,
    input.data.isActive,
  );
  if (!result.ok) return { ok: false, message: errorMessages[result.error] };

  revalidatePath(USERS_PATH);
  return {
    ok: true,
    message: result.data.isActive
      ? `${result.data.name} can sign in again.`
      : `${result.data.name} was deactivated and signed out.`,
  };
}

export async function resetUserPasswordAction(
  userId: string,
  _prev: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const auth = await authorize("users:manage");
  if (!auth.ok) return { status: "error", message: auth.message };

  const id = userIdSchema.safeParse(userId);
  if (!id.success) {
    return { status: "error", message: errorMessages.NOT_FOUND };
  }

  const parsed = passwordFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf<PasswordFormField>(parsed.error),
    };
  }

  const result = await service.resetUserPassword(
    auth.user.id,
    id.data,
    parsed.data.password,
  );
  if (!result.ok) {
    return { status: "error", message: errorMessages[result.error] };
  }

  return {
    status: "success",
    message: `Password changed. ${result.data.name} was signed out everywhere.`,
  };
}
