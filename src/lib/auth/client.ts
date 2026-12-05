/**
 * Cliente de Better Auth para el navegador (Client Components): iniciar y
 * cerrar sesión. Llama a las rutas /api/auth/*, donde se aplica el límite de
 * intentos de login. Sin baseURL: usa el mismo dominio de la página.
 */
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();
