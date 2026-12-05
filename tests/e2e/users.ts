/**
 * Usuarios de E2E. El global setup los crea en la base de E2E y
 * auth.setup.ts inicia sesión con cada uno y guarda su sesión en `storageState`.
 */
export const E2E_USERS = {
  owner: {
    name: "Olivia Owner",
    email: "owner@e2e.test",
    password: "owner-e2e-password",
    storageState: "tests/e2e/.auth/owner.json",
  },
  staff: {
    name: "Sam Staff",
    email: "staff@e2e.test",
    password: "staff-e2e-password",
    storageState: "tests/e2e/.auth/staff.json",
  },
} as const;

export type E2ERole = keyof typeof E2E_USERS;
