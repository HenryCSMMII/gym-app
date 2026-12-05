/**
 * Paginación con enlaces ("Showing 1–10 of 23" · ‹ Page 1 of 3 ›).
 * Componente compartido por las listas de varias features.
 */
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";

type PaginationProps = {
  page: number;
  pageCount: number;
  pageSize: number;
  /** Filas que se muestran en esta página. */
  shown: number;
  total: number;
  /** URL de una página (conserva los filtros actuales). */
  hrefFor: (page: number) => string;
};

export function Pagination({
  page,
  pageCount,
  pageSize,
  shown,
  total,
  hrefFor,
}: PaginationProps) {
  const from = (page - 1) * pageSize + 1;
  const to = from + shown - 1;

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between text-sm text-muted-foreground"
    >
      <p>
        {shown > 0
          ? `Showing ${from}–${to} of ${total}`
          : `Page ${page} is empty (${total} in total)`}
      </p>
      <div className="flex items-center gap-2">
        <PageLink
          href={hrefFor(page - 1)}
          disabled={page <= 1}
          label="Previous page"
        >
          <ChevronLeftIcon />
        </PageLink>
        <span className="tabular-nums">
          Page {page} of {pageCount}
        </span>
        <PageLink
          href={hrefFor(page + 1)}
          disabled={page >= pageCount}
          label="Next page"
        >
          <ChevronRightIcon />
        </PageLink>
      </div>
    </nav>
  );
}

function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <Button variant="outline" size="icon-sm" disabled aria-label={label}>
        {children}
      </Button>
    );
  }
  // Un enlace real (no un <Button>) para que lectores de pantalla lo anuncien
  // como "enlace"; solo toma el estilo de botón.
  return (
    <Link
      href={href}
      scroll={false}
      aria-label={label}
      className={buttonVariants({ variant: "outline", size: "icon-sm" })}
    >
      {children}
    </Link>
  );
}
