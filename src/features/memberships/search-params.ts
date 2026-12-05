import type { MembershipsQuery } from "./schemas";

/** URL de la lista de membresías, omitiendo los valores por defecto. */
export function membershipsHref(query: Partial<MembershipsQuery>): string {
  const params = new URLSearchParams();
  if (query.view && query.view !== "all") params.set("view", query.view);
  if (query.q) params.set("q", query.q);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return search ? `/memberships?${search}` : "/memberships";
}
