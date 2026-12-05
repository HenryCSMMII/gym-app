"use client";

import { SearchIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { checkInQuerySchema } from "../schemas";

const SEARCH_DEBOUNCE_MS = 250;

/**
 * Buscador de recepción. El texto vive en la URL (?q=). Usa useSearchParams:
 * debe renderizarse dentro de <Suspense>.
 */
export function CheckInSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { q } = checkInQuerySchema.parse(Object.fromEntries(searchParams));

  useEffect(() => () => clearTimeout(debounce.current), []);

  function onChange(value: string) {
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      const text = value.trim();
      startTransition(() => {
        router.replace(
          text ? `${pathname}?q=${encodeURIComponent(text)}` : pathname,
          { scroll: false },
        );
      });
    }, SEARCH_DEBOUNCE_MS);
  }

  return (
    <div className={cn("relative sm:w-96", isPending && "opacity-70")}>
      <SearchIcon
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        aria-label="Find a member"
        placeholder="Type a name or email"
        defaultValue={q}
        onChange={(event) => onChange(event.target.value)}
        className="pl-8"
        autoFocus
        aria-busy={isPending}
      />
    </div>
  );
}

export function CheckInSearchSkeleton() {
  return <div className="h-8 rounded-lg border sm:w-96" />;
}
