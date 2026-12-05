/**
 * CAPA: service. Reglas de negocio de los usuarios del gimnasio.
 *
 * - El email es único.
 * - Los usuarios no se borran: se desactivan (no pueden iniciar sesión y se
 *   cierran sus sesiones).
 * - Nadie puede cambiarse el rol ni desactivarse a sí mismo (evita quedarse
 *   fuera por error).
 * - Siempre queda al menos un dueño activo.
 *
 * `actorId` es el usuario que hace el cambio (lo da la action, de la sesión).
 */
import type { Role } from "@/lib/auth/permissions";
import { err, ok, type Result } from "@/lib/result";

import * as repository from "./repository";
import type { User } from "./repository";
import type { UserInput } from "./schemas";

export type { User };

export type UserError = "NOT_FOUND" | "EMAIL_TAKEN" | "SELF" | "LAST_OWNER";

export function listUsers(): Promise<User[]> {
  return repository.findAllUsers();
}

export async function createUser(
  actorId: string,
  input: UserInput,
): Promise<Result<User, UserError>> {
  if (await repository.findUserByEmail(input.email)) {
    return err("EMAIL_TAKEN");
  }
  return ok(await repository.insertUser(input, actorId));
}

/** ¿Quitarle a este usuario su condición de dueño activo deja al gimnasio sin dueños? */
async function isLastActiveOwner(user: User): Promise<boolean> {
  if (user.role !== "owner" || !user.isActive) return false;
  return (await repository.countActiveOwners()) <= 1;
}

export async function setUserRole(
  actorId: string,
  userId: string,
  role: Role,
): Promise<Result<User, UserError>> {
  if (actorId === userId) return err("SELF");
  const user = await repository.findUserById(userId);
  if (!user) return err("NOT_FOUND");
  if (user.role === role) return ok(user);
  if (role !== "owner" && (await isLastActiveOwner(user))) {
    return err("LAST_OWNER");
  }
  return ok(await repository.updateUserRole(userId, role, actorId));
}

export async function setUserActive(
  actorId: string,
  userId: string,
  isActive: boolean,
): Promise<Result<User, UserError>> {
  if (actorId === userId) return err("SELF");
  const user = await repository.findUserById(userId);
  if (!user) return err("NOT_FOUND");
  if (user.isActive === isActive) return ok(user);
  if (!isActive && (await isLastActiveOwner(user))) {
    return err("LAST_OWNER");
  }
  return ok(await repository.updateUserActive(userId, isActive, actorId));
}

/**
 * El dueño le asigna una contraseña nueva a otro usuario (p. ej. si la
 * olvidó). Cierra sus sesiones. La propia contraseña no se cambia por aquí.
 */
export async function resetUserPassword(
  actorId: string,
  userId: string,
  password: string,
): Promise<Result<User, UserError>> {
  if (actorId === userId) return err("SELF");
  const user = await repository.findUserById(userId);
  if (!user) return err("NOT_FOUND");
  await repository.updateUserPassword(userId, password, actorId);
  return ok(user);
}
