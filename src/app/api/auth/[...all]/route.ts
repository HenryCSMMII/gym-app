// Rutas HTTP del login (Better Auth): /api/auth/sign-in/email, /sign-out, etc.
import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth/server";

export const { GET, POST } = toNextJsHandler(auth);
