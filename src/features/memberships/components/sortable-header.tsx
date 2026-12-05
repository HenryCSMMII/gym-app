/**
 * Encabezado de columna ordenable: un clic ordena ascendente, otro
 * descendente. El orden vive en la URL (?sort=&dir=). Server Component.
 *
 * Accesibilidad: el enlace se llama como la columna ("Price") y el estado del
 * orden lo anuncia aria-sort en el <th>; no se usa aria-label en el enlace
 * porque reemplazaría el nombre de la columna para lectores de pantalla.
 */
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import Link from "next/link";

import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";

import type { MembershipSortField, MembershipsQuery } from "../schemas";
import { membershipsHref } from "../search-params";

type SortableHeaderProps = {
  label: string;
  field: MembershipSortField;
  query: MembershipsQuery;
  align?: "left" | "right";
  className?: string;
  /** Control de filtro de la columna (opcional). */
  filter?: React.ReactNode;
};

export function SortableHeader({
  label,
  field,
  query,
  align = "left",
  className,
  filter,
}: SortableHeaderProps) {
  const isSorted = query.sort === field;
  const nextDir = isSorted && query.dir === "asc" ? "desc" : "asc";
  const Icon = !isSorted
    ? ArrowUpDownIcon
    : query.dir === "asc"
      ? ArrowUpIcon
      : ArrowDownIcon;

  return (
    <TableHead
      aria-sort={
        isSorted
          ? query.dir === "asc"
            ? "ascending"
            : "descending"
          : undefined
      }
      className={className}
    >
      <div
        className={cn(
          "flex items-center gap-0.5",
          align === "right" && "justify-end",
        )}
      >
        <Link
          href={membershipsHref({
            ...query,
            sort: field,
            dir: nextDir,
            page: 1,
          })}
          scroll={false}
          className="-ml-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-muted hover:text-foreground"
          title={`Sort ${nextDir === "asc" ? "ascending" : "descending"}`}
        >
          {label}
          <Icon
            className={cn(
              "size-3.5",
              isSorted ? "text-foreground" : "text-muted-foreground/60",
            )}
            aria-hidden
          />
        </Link>
        {filter}
      </div>
    </TableHead>
  );
}
