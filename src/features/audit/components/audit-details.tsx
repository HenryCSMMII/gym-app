/**
 * Detalle de un registro de auditoría: qué cambió (antes → después) o los
 * datos al crear, borrar o cancelar. Para una membresía con descuento,
 * muestra el descuento aparte.
 */
import { Badge } from "@/components/ui/badge";
import type { AuditDetails } from "@/lib/audit";
import { formatCents } from "@/lib/format";

import { discountCents, fieldLabel, formatAuditValue } from "./audit-labels";

export function AuditDetailsView({
  action,
  details,
}: {
  action: string;
  details: AuditDetails | null;
}) {
  const changes = Object.entries(details?.changes ?? {});
  const discount =
    action === "membership.assigned" ? discountCents(details?.values) : 0;
  // El precio del plan solo aporta si hubo descuento; los vacíos no se muestran.
  const values = Object.entries(details?.values ?? {}).filter(
    ([field, value]) =>
      value !== null && (field !== "listPriceCents" || discount > 0),
  );

  if (changes.length === 0 && values.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <div className="space-y-1">
      {changes.length > 0 && (
        <ul className="space-y-0.5">
          {changes.map(([field, { from, to }]) => (
            <li key={field}>
              <span className="text-muted-foreground">
                {fieldLabel(field)}:
              </span>{" "}
              <span className="text-muted-foreground line-through">
                {formatAuditValue(field, from)}
              </span>
              <span aria-hidden> → </span>
              <span className="sr-only"> changed to </span>
              {formatAuditValue(field, to)}
            </li>
          ))}
        </ul>
      )}
      {values.length > 0 && (
        <dl className="flex flex-wrap gap-x-3 gap-y-0.5">
          {values.map(([field, value]) => (
            <div key={field}>
              <dt className="inline text-muted-foreground">
                {fieldLabel(field)}:
              </dt>{" "}
              <dd className="inline">{formatAuditValue(field, value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {discount > 0 && (
        <Badge variant="outline">Discount {formatCents(discount)}</Badge>
      )}
    </div>
  );
}
