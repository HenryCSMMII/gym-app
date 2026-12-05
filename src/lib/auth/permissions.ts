/**
 * Qué puede hacer cada rol. Reglas puras (sin Next.js ni base de datos): se
 * usan en el servidor para autorizar (actions y páginas) y para decidir qué
 * botones mostrar. Ocultar un botón es comodidad; la seguridad está en que
 * cada action vuelve a comprobar el permiso.
 *
 * - owner (dueño): todo, incluida la auditoría (quién cambió qué).
 * - staff (recepción): opera el día a día (miembros, asignar membresías con
 *   su cobro, asistencia y reportes), pero no borra, no cancela membresías,
 *   no toca los planes, no administra usuarios ni ve la auditoría.
 */
export const ROLES = ["owner", "staff"] as const;
export type Role = (typeof ROLES)[number];

const permissionsByRole = {
  owner: [
    "members:write",
    "members:delete",
    "memberships:assign",
    "memberships:cancel",
    "checkins:record",
    "reports:view",
    "plans:manage",
    "users:manage",
    "audit:view",
  ],
  staff: [
    "members:write",
    "memberships:assign",
    "checkins:record",
    "reports:view",
  ],
} as const satisfies Record<Role, readonly string[]>;

export type Permission = (typeof permissionsByRole)["owner"][number];

export function can(role: Role, permission: Permission): boolean {
  return (permissionsByRole[role] as readonly Permission[]).includes(
    permission,
  );
}

/**
 * Convierte el rol guardado (texto libre en la base) a un Role conocido.
 * Ante cualquier valor desconocido o vacío se asume el de menos privilegios.
 */
export function toRole(value: string | null | undefined): Role {
  return value === "owner" ? "owner" : "staff";
}
