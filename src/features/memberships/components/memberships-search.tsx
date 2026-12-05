"use client";

import { SearchIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { membershipsQuerySchema } from "../schemas";
import { membershipsHref } from "../search-params";

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Búsqueda por miembro o plan. Conserva la vista actual y vuelve a la página 1.
 * Usa useSearchParams: debe renderizarse dentro de <Suspense>.
 */
export function MembershipsSearch() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { q, view } = membershipsQuerySchema.parse(
    Object.fromEntries(searchParams),
  );

  useEffect(() => () => clearTimeout(debounce.current), []);

  function onChange(value: string) {
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      startTransition(() => {
        router.replace(membershipsHref({ view, q: value.trim() }), {
          scroll: false,
        });
      });
    }, SEARCH_DEBOUNCE_MS);
  }

  return (
    <div className={cn("relative sm:w-80", isPending && "opacity-70")}>
      <SearchIcon
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        aria-label="Search memberships"
        placeholder="Search by member or plan"
        defaultValue={q}
        onChange={(event) => onChange(event.target.value)}
        className="pl-8"
      />
    </div>
  );
}

export function MembershipsSearchSkeleton() {
  return <div className="h-8 sm:w-80" aria-hidden />;
}
