"use client";

/**
 * Filtros de columna de la lista de membresías (plan, fechas, monto pagado).
 * Leen y escriben la URL: al aplicar uno se conserva el resto y se vuelve a
 * la página 1. Usan useSearchParams: se renderizan dentro de <Suspense>.
 */
import { FilterIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import type { PlanOption } from "../service";
import { type MembershipsQuery, parseMembershipsQuery } from "../schemas";
import { membershipsHref } from "../search-params";

function useMembershipsQuery() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const query = parseMembershipsQuery(new URLSearchParams(searchParams));

  function update(changes: Partial<MembershipsQuery>) {
    startTransition(() => {
      router.replace(membershipsHref({ ...query, ...changes, page: 1 }), {
        scroll: false,
      });
    });
  }
  return { query, update, isPending };
}

function FilterButton({
  label,
  active,
  ...props
}: { label: string; active: boolean } & React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant={active ? "secondary" : "ghost"}
      size="icon-xs"
      aria-label={`Filter by ${label}${active ? " (active)" : ""}`}
      className={cn(!active && "text-muted-foreground/70")}
      {...props}
    >
      <FilterIcon className={cn(active && "fill-current")} />
    </Button>
  );
}

// ── Plan ────────────────────────────────────────────────────────────────────

export function PlanFilter({ plans }: { plans: PlanOption[] }) {
  const { query, update } = useMembershipsQuery();
  const selected = new Set(query.plan);

  function toggle(planId: string, checked: boolean) {
    const next = new Set(selected);
    if (checked) next.add(planId);
    else next.delete(planId);
    update({ plan: [...next] });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<FilterButton label="plan" active={selected.size > 0} />}
      />
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Show plans</DropdownMenuLabel>
          {plans.map((plan) => (
            <DropdownMenuCheckboxItem
              key={plan.id}
              checked={selected.has(plan.id)}
              onCheckedChange={(checked) => toggle(plan.id, checked)}
              closeOnClick={false}
            >
              {plan.name}
              {!plan.isActive && (
                <span className="text-muted-foreground"> (inactive)</span>
              )}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
        {selected.size > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => update({ plan: [] })}>
              Clear plan filter
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ── Rango (fechas o montos) ─────────────────────────────────────────────────

type RangeFilterProps = {
  /** Nombre de la columna, en minúsculas ("start date"). */
  label: string;
  kind: "date" | "money";
  fromKey: "startFrom" | "endFrom" | "minPaid";
  toKey: "startTo" | "endTo" | "maxPaid";
};

function RangeFilter({ label, kind, fromKey, toKey }: RangeFilterProps) {
  const { query, update } = useMembershipsQuery();
  const current = {
    from: query[fromKey] === undefined ? "" : String(query[fromKey]),
    to: query[toKey] === undefined ? "" : String(query[toKey]),
  };
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(current.from);
  const [to, setTo] = useState(current.to);
  const active = current.from !== "" || current.to !== "";

  const parse = (value: string) =>
    value === "" ? undefined : kind === "money" ? Number(value) : value;

  function onOpenChange(next: boolean) {
    // Al abrir, partir de lo que dice la URL.
    if (next) {
      setFrom(current.from);
      setTo(current.to);
    }
    setOpen(next);
  }

  function apply(event: React.FormEvent) {
    event.preventDefault();
    update({ [fromKey]: parse(from), [toKey]: parse(to) });
    setOpen(false);
  }

  function clear() {
    update({ [fromKey]: undefined, [toKey]: undefined });
    setOpen(false);
  }

  const inputProps =
    kind === "date"
      ? { type: "date" }
      : { type: "number", min: 0, step: "0.01", inputMode: "decimal" as const };
  const fromLabel = kind === "date" ? "From" : "Min ($)";
  const toLabel = kind === "date" ? "To" : "Max ($)";
  const id = `filter-${fromKey}`;

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={<FilterButton label={label} active={active} />} />
      <PopoverContent align="start" className="w-64">
        <form onSubmit={apply} className="space-y-3">
          <PopoverTitle className="text-sm font-medium">
            Filter by {label}
          </PopoverTitle>
          <div className="grid grid-cols-2 gap-2">
            <Field>
              <FieldLabel htmlFor={`${id}-from`}>{fromLabel}</FieldLabel>
              <Input
                id={`${id}-from`}
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                {...inputProps}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-to`}>{toLabel}</FieldLabel>
              <Input
                id={`${id}-to`}
                value={to}
                onChange={(event) => setTo(event.target.value)}
                {...inputProps}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            {active && (
              <Button type="button" variant="ghost" size="sm" onClick={clear}>
                Clear
              </Button>
            )}
            <Button type="submit" size="sm">
              Apply
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

export function StartDateFilter() {
  return (
    <RangeFilter
      label="start date"
      kind="date"
      fromKey="startFrom"
      toKey="startTo"
    />
  );
}

export function EndDateFilter() {
  return (
    <RangeFilter label="end date" kind="date" fromKey="endFrom" toKey="endTo" />
  );
}

export function PaidFilter() {
  return (
    <RangeFilter
      label="amount paid"
      kind="money"
      fromKey="minPaid"
      toKey="maxPaid"
    />
  );
}
