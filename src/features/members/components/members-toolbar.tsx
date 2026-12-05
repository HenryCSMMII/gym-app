"use client";

import { SearchIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import {
  type MemberStatusFilter,
  memberStatusFilters,
  membersQuerySchema,
} from "../schemas";
import { membersHref } from "../search-params";

const statusLabels: Record<MemberStatusFilter, string> = {
  all: "All",
  active: "Active",
  inactive: "Inactive",
};

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Búsqueda y filtro por estado. El estado vive en la URL (?q=&status=), así
 * que se puede compartir el enlace y el botón "atrás" funciona.
 * Usa useSearchParams: debe renderizarse dentro de <Suspense>.
 */
export function MembersToolbar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined);

  const { q, status } = membersQuerySchema.parse(
    Object.fromEntries(searchParams),
  );

  useEffect(() => () => clearTimeout(debounce.current), []);

  // Cambiar búsqueda o filtro vuelve a la página 1.
  function navigate(next: { q: string; status: MemberStatusFilter }) {
    startTransition(() => {
      router.replace(membersHref(next), { scroll: false });
    });
  }

  function onSearchChange(value: string) {
    clearTimeout(debounce.current);
    debounce.current = setTimeout(
      () => navigate({ q: value.trim(), status }),
      SEARCH_DEBOUNCE_MS,
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        isPending && "opacity-70",
      )}
      aria-busy={isPending}
    >
      <div className="relative sm:w-80">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          aria-label="Search members"
          placeholder="Search by name or email"
          defaultValue={q}
          onChange={(event) => onSearchChange(event.target.value)}
          className="pl-8"
        />
      </div>

      <div
        role="group"
        aria-label="Filter by status"
        className="flex gap-1 rounded-lg border p-0.5"
      >
        {memberStatusFilters.map((filter) => (
          <Button
            key={filter}
            size="sm"
            variant={filter === status ? "secondary" : "ghost"}
            aria-pressed={filter === status}
            onClick={() => navigate({ q, status: filter })}
          >
            {statusLabels[filter]}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function MembersToolbarSkeleton() {
  return <div className="h-8" aria-hidden />;
}
