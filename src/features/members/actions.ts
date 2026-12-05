"use server";

/**
 * CAPA: actions. Puerta de entrada desde la UI: valida con Zod, llama al
 * service y traduce el resultado a mensajes para el usuario.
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
  type MemberFormField,
  memberFormSchema,
  memberIdSchema,
} from "./schemas";
import * as service from "./service";
import type { MemberError } from "./service";

export type MemberFormState = FormState<MemberFormField>;

const errorMessages: Record<MemberError, string> = {
  NOT_FOUND: "This member no longer exists.",
  EMAIL_TAKEN: "Another member already uses this email.",
  HAS_MEMBERSHIPS:
    "This member has memberships, so they can't be deleted. Deactivate them instead.",
};

/** Revalida la lista y todas las fichas (/members/[id]). */
function revalidateMembers() {
  revalidatePath("/members", "layout");
}

async function saveMember(
  memberId: string | null,
  formData: FormData,
): Promise<MemberFormState> {
  const values = formDataToObject(formData);
  const auth = await authorize("members:write");
  if (!auth.ok) return { status: "error", message: auth.message, values };

  const parsed = memberFormSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf<MemberFormField>(parsed.error),
      values,
    };
  }

  const result = memberId
    ? await service.updateMember(memberId, parsed.data, auth.user.id)
    : await service.createMember(parsed.data, auth.user.id);

  if (!result.ok) {
    return result.error === "EMAIL_TAKEN"
      ? {
          status: "error",
          fieldErrors: { email: [errorMessages.EMAIL_TAKEN] },
          values,
        }
      : { status: "error", message: errorMessages[result.error], values };
  }

  revalidateMembers();
  const fullName = `${result.data.firstName} ${result.data.lastName}`;
  return {
    status: "success",
    message: memberId ? `${fullName} updated.` : `${fullName} added.`,
  };
}

export async function createMemberAction(
  _prev: MemberFormState,
  formData: FormData,
): Promise<MemberFormState> {
  return saveMember(null, formData);
}

export async function updateMemberAction(
  memberId: string,
  _prev: MemberFormState,
  formData: FormData,
): Promise<MemberFormState> {
  const id = memberIdSchema.safeParse(memberId);
  if (!id.success) {
    return { status: "error", message: errorMessages.NOT_FOUND };
  }
  return saveMember(id.data, formData);
}

export async function setMemberStatusAction(
  memberId: string,
  status: "ACTIVE" | "INACTIVE",
): Promise<ActionResult> {
  const auth = await authorize("members:write");
  if (!auth.ok) return { ok: false, message: auth.message };

  const input = z
    .object({ id: memberIdSchema, status: z.enum(["ACTIVE", "INACTIVE"]) })
    .safeParse({ id: memberId, status });
  if (!input.success) {
    return { ok: false, message: "Invalid request." };
  }

  const result = await service.setMemberStatus(
    input.data.id,
    input.data.status,
    auth.user.id,
  );
  if (!result.ok) {
    return { ok: false, message: errorMessages[result.error] };
  }

  revalidateMembers();
  const { firstName, lastName, status: newStatus } = result.data;
  return {
    ok: true,
    message: `${firstName} ${lastName} ${newStatus === "ACTIVE" ? "reactivated" : "deactivated"}.`,
  };
}

export async function deleteMemberAction(
  memberId: string,
): Promise<ActionResult> {
  const auth = await authorize("members:delete");
  if (!auth.ok) return { ok: false, message: auth.message };

  const id = memberIdSchema.safeParse(memberId);
  if (!id.success) {
    return { ok: false, message: "Invalid request." };
  }

  const result = await service.deleteMember(id.data, auth.user.id);
  if (!result.ok) {
    return { ok: false, message: errorMessages[result.error] };
  }

  revalidateMembers();
  return { ok: true, message: "Member deleted." };
}
