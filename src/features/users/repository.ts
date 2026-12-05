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
import { auditLogData } from "@/lib/audit";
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

// ── Escrituras: cada una registra su auditoría ─────────────────────────────

/**
 * Crea el usuario con Better Auth y después registra la auditoría. Es la
 * única escritura que no comparte transacción con su registro: Better Auth
 * guarda el usuario por su cuenta (ver docs/adr/0007-auditoria.md).
 */
export async function insertUser(
  input: UserInput,
  actorId: string | null,
): Promise<User> {
  // Sin cabeceras: llamada del propio servidor (el permiso ya lo comprobó la
  // action). Better Auth cifra la contraseña y crea la credencial.
  const { user } = await auth.api.createUser({ body: input });
  await db.auditLog.create({
    data: auditLogData({
      actorId,
      action: "user.created",
      entityId: user.id,
      entityLabel: input.name,
      // Sin la contraseña.
      values: { name: input.name, email: input.email, role: input.role },
    }),
  });
  return (await findUserById(user.id))!;
}

export async function updateUserRole(
  id: string,
  role: Role,
  actorId: string | null,
): Promise<User> {
  return db.$transaction(async (tx) => {
    const before = await tx.user.findUniqueOrThrow({
      where: { id },
      select: { role: true },
    });
    const row = await tx.user.update({
      where: { id },
      data: { role },
      select: userSelect,
    });
    await tx.auditLog.create({
      data: auditLogData({
        actorId,
        action: "user.role_changed",
        entityId: id,
        entityLabel: row.name,
        changes: { role: { from: toRole(before.role), to: role } },
      }),
    });
    return toUser(row);
  });
}

/** Desactiva (y cierra sus sesiones) o reactiva a un usuario. */
export async function updateUserActive(
  id: string,
  isActive: boolean,
  actorId: string | null,
): Promise<User> {
  return db.$transaction(async (tx) => {
    const row = await tx.user.update({
      where: { id },
      data: isActive
        ? { banned: false, banReason: null, banExpires: null }
        : { banned: true, banReason: "Deactivated by the gym owner" },
      select: userSelect,
    });
    if (!isActive) {
      await tx.session.deleteMany({ where: { userId: id } });
    }
    await tx.auditLog.create({
      data: auditLogData({
        actorId,
        action: isActive ? "user.reactivated" : "user.deactivated",
        entityId: id,
        entityLabel: row.name,
      }),
    });
    return toUser(row);
  });
}

/** Cambia la contraseña y cierra todas las sesiones del usuario. */
export async function updateUserPassword(
  id: string,
  password: string,
  actorId: string | null,
): Promise<void> {
  const context = await auth.$context;
  const hash = await context.password.hash(password);
  await db.$transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({
      where: { id },
      select: { name: true },
    });
    await tx.account.updateMany({
      where: { userId: id, providerId: "credential" },
      data: { password: hash },
    });
    await tx.session.deleteMany({ where: { userId: id } });
    // Solo el hecho: nunca la contraseña ni su hash.
    await tx.auditLog.create({
      data: auditLogData({
        actorId,
        action: "user.password_reset",
        entityId: id,
        entityLabel: user.name,
      }),
    });
  });
}
