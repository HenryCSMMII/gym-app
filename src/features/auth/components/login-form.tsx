"use client";

/**
 * Formulario de login. A diferencia del resto de formularios, no usa una
 * Server Action: envía los datos a /api/auth/sign-in/email (Better Auth),
 * que es donde se aplica el límite de intentos contra quien prueba
 * contraseñas una tras otra. Ver docs/adr/0003-autenticacion-better-auth.md.
 */
import { useRouter } from "next/navigation";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  fieldErrorsOf,
  type FormState,
  formDataToObject,
} from "@/lib/action-state";
import { authClient } from "@/lib/auth/client";

import { type LoginFormField, loginSchema } from "../schemas";

type LoginFormState = FormState<LoginFormField>;

const initialState: LoginFormState = { status: "idle" };

/** Mensaje para el usuario según la respuesta del servidor. */
function loginErrorMessage(error: { status: number; message?: string }) {
  if (error.status === 429) {
    return "Too many attempts. Wait a minute and try again.";
  }
  if (error.status === 403) {
    return error.message || "This account has been deactivated.";
  }
  // Mismo mensaje si el email no existe o la contraseña es incorrecta: no se
  // revela qué cuentas existen.
  return "Invalid email or password.";
}

export function LoginForm() {
  const router = useRouter();

  const [state, formAction, pending] = useActionState(
    async (
      _prev: LoginFormState,
      formData: FormData,
    ): Promise<LoginFormState> => {
      const values = formDataToObject(formData);
      const parsed = loginSchema.safeParse(values);
      if (!parsed.success) {
        return {
          status: "error",
          fieldErrors: fieldErrorsOf<LoginFormField>(parsed.error),
          values: { email: values.email },
        };
      }

      const { error } = await authClient.signIn.email(parsed.data);
      if (error) {
        return {
          status: "error",
          message: loginErrorMessage(error),
          // La contraseña nunca se devuelve al formulario.
          values: { email: values.email },
        };
      }

      router.replace("/");
      router.refresh();
      return { status: "success" };
    },
    initialState,
  );

  const errorsOf = (field: LoginFormField) =>
    state.fieldErrors?.[field]?.map((message) => ({ message }));

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        {state.status === "error" && state.message && (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        )}

        <Field data-invalid={!!errorsOf("email")}>
          <FieldLabel htmlFor="login-email">Email</FieldLabel>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            defaultValue={state.values?.email ?? ""}
            aria-invalid={!!errorsOf("email")}
            autoFocus
          />
          <FieldError errors={errorsOf("email")} />
        </Field>

        <Field data-invalid={!!errorsOf("password")}>
          <FieldLabel htmlFor="login-password">Password</FieldLabel>
          <Input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errorsOf("password")}
          />
          <FieldError errors={errorsOf("password")} />
        </Field>

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  );
}
