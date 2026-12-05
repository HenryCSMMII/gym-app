/**
 * Filtros de /audit: usuario, tipo de registro y rango de fechas. Es un
 * formulario GET (next/form): al aplicar, navega a /audit?user=&type=... sin
 * JavaScript propio, y vuelve a la página 1. Server Component.
 */
import Form from "next/form";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { AUDIT_ENTITY_TYPES } from "@/lib/audit";

import type { AuditQuery } from "../schemas";
import { auditHref } from "../search-params";
import type { AuditActorOption } from "../service";
import { entityTypeLabels } from "./audit-labels";

export function AuditFilters({
  query,
  actors,
}: {
  query: AuditQuery;
  actors: AuditActorOption[];
}) {
  const hasFilters = Boolean(
    query.user || query.type || query.member || query.from || query.to,
  );

  return (
    // La key reinicia los campos cuando cambia la URL (p. ej. "Clear filters"
    // o el botón atrás). <Form> no admite key propia.
    <div key={auditHref(query)} className="space-y-3">
      <Form
        action="/audit"
        replace
        scroll={false}
        className="flex flex-wrap items-end gap-3"
      >
        {query.member && (
          <input type="hidden" name="member" value={query.member} />
        )}
        <Field className="w-auto">
          <FieldLabel htmlFor="audit-user">User</FieldLabel>
          <NativeSelect
            id="audit-user"
            name="user"
            defaultValue={query.user ?? ""}
          >
            <NativeSelectOption value="">All users</NativeSelectOption>
            {actors.map((actor) => (
              <NativeSelectOption key={actor.id} value={actor.id}>
                {actor.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field className="w-auto">
          <FieldLabel htmlFor="audit-type">Type</FieldLabel>
          <NativeSelect
            id="audit-type"
            name="type"
            defaultValue={query.type ?? ""}
          >
            <NativeSelectOption value="">All types</NativeSelectOption>
            {AUDIT_ENTITY_TYPES.map((type) => (
              <NativeSelectOption key={type} value={type}>
                {entityTypeLabels[type]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field className="w-auto">
          <FieldLabel htmlFor="audit-from">From</FieldLabel>
          <Input
            id="audit-from"
            name="from"
            type="date"
            defaultValue={query.from ?? ""}
          />
        </Field>
        <Field className="w-auto">
          <FieldLabel htmlFor="audit-to">To</FieldLabel>
          <Input
            id="audit-to"
            name="to"
            type="date"
            defaultValue={query.to ?? ""}
          />
        </Field>
        <Button type="submit" variant="secondary">
          Apply filters
        </Button>
        {hasFilters && (
          <Link
            href="/audit"
            replace
            scroll={false}
            className={buttonVariants({ variant: "ghost" })}
          >
            Clear filters
          </Link>
        )}
      </Form>
      {query.member && (
        <p className="text-sm text-muted-foreground">
          Showing the activity of one member.{" "}
          <Link
            href={auditHref({ ...query, member: undefined, page: 1 })}
            replace
            scroll={false}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Show everyone
          </Link>
        </p>
      )}
    </div>
  );
}
