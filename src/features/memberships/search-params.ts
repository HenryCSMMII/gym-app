import type { MembershipsQuery } from "./schemas";

/**
 * URL de la lista de membresías. Omite los valores por defecto para que las
 * URLs queden limpias (/memberships en vez de /memberships?view=all&page=1).
 */
export function membershipsHref(query: Partial<MembershipsQuery>): string {
  const params = new URLSearchParams();
  if (query.view && query.view !== "all") params.set("view", query.view);
  if (query.q) params.set("q", query.q);
  for (const planId of query.plan ?? []) params.append("plan", planId);
  for (const key of ["startFrom", "startTo", "endFrom", "endTo"] as const) {
    const value = query[key];
    if (value) params.set(key, value);
  }
  if (query.minPrice !== undefined)
    params.set("minPrice", String(query.minPrice));
  if (query.maxPrice !== undefined)
    params.set("maxPrice", String(query.maxPrice));
  if (query.sort) {
    params.set("sort", query.sort);
    params.set("dir", query.dir ?? "asc");
  }
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return search ? `/memberships?${search}` : "/memberships";
}

/** Columnas sin filtros (conserva vista, búsqueda y orden). */
export function withoutColumnFilters(
  query: MembershipsQuery,
): Partial<MembershipsQuery> {
  return { view: query.view, q: query.q, sort: query.sort, dir: query.dir };
}
