import type { AuditQuery } from "./schemas";

/** URL de /audit con filtros. Omite los vacíos y la página 1. */
export function auditHref(query: Partial<AuditQuery>): string {
  const params = new URLSearchParams();
  for (const key of ["user", "type", "member", "from", "to"] as const) {
    const value = query[key];
    if (value) params.set(key, value);
  }
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return search ? `/audit?${search}` : "/audit";
}
