import { z } from "zod";

/**
 * Datos del formulario de login. Solo se exige que no estén vacíos: si la
 * contraseña es correcta o no lo decide el servidor (Better Auth).
 */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address." })),
  password: z.string().min(1, { error: "Enter your password." }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type LoginFormField = keyof LoginInput;
