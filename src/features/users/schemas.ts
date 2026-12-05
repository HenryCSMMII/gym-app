import { z } from "zod";

import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { ROLES } from "@/lib/auth/permissions";

/** Ids que genera Better Auth: letras, números, guiones. */
export const userIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,64}$/, { message: "Invalid user id" });

export const roleSchema = z.enum(ROLES, { error: "Choose a role." });

const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, {
    error: `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
  })
  .max(128, { error: "Use at most 128 characters." });

/** Alta de un usuario (lo hace el dueño desde la app). */
export const userFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Enter a name." })
    .max(100, { error: "Use at most 100 characters." }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address." })),
  role: roleSchema,
  password: passwordSchema,
});

export type UserFormField = keyof z.input<typeof userFormSchema>;
export type UserInput = z.output<typeof userFormSchema>;

/** Contraseña nueva que el dueño le asigna a un usuario. */
export const passwordFormSchema = z.object({ password: passwordSchema });

export type PasswordFormField = keyof z.input<typeof passwordFormSchema>;
