/**
 * CAPA: repository. Acceso a los usuarios del login (tablas de Better Auth).
 * Sin reglas de negocio: solo lee y escribe.
 *
 * Crear un usuario y cifrar contraseñas se hace con Better Auth (mismo
 * algoritmo que usa el login). Los cambios de rol y de estado van directo a
 * la base. Cuando un cambio debe sacar al usuario de la app (desactivarlo,
 * cambiarle la contraseña), se borran sus sesiones.
 */
import type { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { type Role, toRole } from "@/lib/auth/permissions";

import type { UserInput } from "./schemas";

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  banned: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;

/** Usuario tal como lo usa la app (nunca contraseñas ni sesiones). */
export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
};

function toUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: toRole(row.role),
    isActive: !row.banned,
    createdAt: row.createdAt,
  };
}

/** Activos primero; dentro de cada grupo, dueños primero y por nombre. */
export async function findAllUsers(): Promise<User[]> {
  const rows = await db.user.findMany({
    select: userSelect,
    orderBy: [{ name: "asc" }],
  });
  const roleOrder = { owner: 0, staff: 1 } as const;
  return rows
    .map(toUser)
    .sort(
      (a, b) =>
        Number(b.isActive) - Number(a.isActive) ||
        roleOrder[a.role] - roleOrder[b.role],
    );
}

export async function findUserById(id: string): Promise<User | null> {
  const row = await db.user.findUnique({ where: { id }, select: userSelect });
  return row ? toUser(row) : null;
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const row = await db.user.findUnique({
    where: { email },
    select: userSelect,
  });
  return row ? toUser(row) : null;
}

/** Dueños que pueden iniciar sesión. */
export function countActiveOwners(): Promise<number> {
  return db.user.count({
    where: { role: "owner", NOT: { banned: true } },
  });
}

export async function insertUser(input: UserInput): Promise<User> {
  // Sin cabeceras: llamada del propio servidor (el permiso ya lo comprobó la
  // action). Better Auth cifra la contraseña y crea la credencial.
  const { user } = await auth.api.createUser({ body: input });
  return (await findUserById(user.id))!;
}

export async function updateUserRole(id: string, role: Role): Promise<User> {
  const row = await db.user.update({
    where: { id },
    data: { role },
    select: userSelect,
  });
  return toUser(row);
}

/** Desactiva (y cierra sus sesiones) o reactiva a un usuario. */
export async function updateUserActive(
  id: string,
  isActive: boolean,
): Promise<User> {
  if (isActive) {
    const row = await db.user.update({
      where: { id },
      data: { banned: false, banReason: null, banExpires: null },
      select: userSelect,
    });
    return toUser(row);
  }

  const [row] = await db.$transaction([
    db.user.update({
      where: { id },
      data: { banned: true, banReason: "Deactivated by the gym owner" },
      select: userSelect,
    }),
    db.session.deleteMany({ where: { userId: id } }),
  ]);
  return toUser(row);
}

/** Cambia la contraseña y cierra todas las sesiones del usuario. */
export async function updateUserPassword(
  id: string,
  password: string,
): Promise<void> {
  const context = await auth.$context;
  const hash = await context.password.hash(password);
  await db.$transaction([
    db.account.updateMany({
      where: { userId: id, providerId: "credential" },
      data: { password: hash },
    }),
    db.session.deleteMany({ where: { userId: id } }),
  ]);
}
