import type { MembersQuery } from "./schemas";

/**
 * Construye la URL de la lista de miembros. Omite los valores por defecto
 * para que las URLs queden limpias (/members en vez de /members?status=all&page=1).
 */
export function membersHref(query: Partial<MembersQuery>): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status && query.status !== "all") {
    params.set("status", query.status);
  }
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return search ? `/members?${search}` : "/members";
}
