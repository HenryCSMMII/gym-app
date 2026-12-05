import { readdirSync } from "node:fs";

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

// Cada carpeta de src/features es una feature aislada.
const features = readdirSync(new URL("./src/features", import.meta.url), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // ── Reglas de arquitectura (ver CLAUDE.md) ────────────────────────────────
  {
    // 1. Solo los repositories (y db.ts) usan Prisma. Excepción: la config
    //    del login (Better Auth) guarda usuarios y sesiones con su adaptador.
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/features/*/repository.ts",
      "src/lib/db.ts",
      "src/lib/auth/server.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/db",
              message:
                "Solo src/features/*/repository.ts puede acceder a la base de datos.",
            },
          ],
        },
      ],
    },
  },
  {
    // 2. Las features no se importan entre sí.
    files: ["src/features/**/*.{ts,tsx}"],
    rules: {
      "import/no-restricted-paths": [
        "error",
        {
          zones: features.map((feature) => ({
            target: `./src/features/${feature}`,
            from: "./src/features",
            except: [`./${feature}`],
            message:
              "Las features no se importan entre sí. Mueve lo compartido a src/lib.",
          })),
        },
      ],
    },
  },

  // Desactiva reglas de estilo que chocan con Prettier (debe ir al final).
  prettier,

  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Cliente de Prisma generado automáticamente.
    "src/generated/**",
  ]),
]);

export default eslintConfig;
