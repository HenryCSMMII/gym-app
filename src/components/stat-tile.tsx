/**
 * Tarjeta de indicador (KPI): etiqueta · valor · contexto o variación.
 *
 * Reglas (guía de visualización de datos):
 * - El valor usa cifras proporcionales (no tabular-nums) por ser un número suelto.
 * - La variación lleva ícono + texto: el color nunca va solo. El texto usa los
 *   colores de texto normales; solo el ícono toma el color de "bien/mal".
 */
import {
  ArrowDownRightIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
} from "lucide-react";
import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type StatDelta = {
  /** Texto ya formateado, p. ej. "+$70.00 vs November". */
  text: string;
  direction: "up" | "down" | "flat";
  /** ¿Que suba es bueno? (ingresos: sí). Define el color del ícono. */
  upIsGood: boolean;
};

type StatTileProps = {
  label: string;
  value: string;
  /** Contexto bajo el valor ("of 12 registered"). */
  hint?: string;
  delta?: StatDelta;
  /** Enlace a la página con el detalle. */
  href?: string;
};

function deltaTone({ direction, upIsGood }: StatDelta) {
  if (direction === "flat") return "text-muted-foreground";
  const good = direction === "up" ? upIsGood : !upIsGood;
  return good ? "text-status-active" : "text-destructive";
}

const deltaIcon = {
  up: ArrowUpRightIcon,
  down: ArrowDownRightIcon,
  flat: ArrowRightIcon,
};

export function StatTile({ label, value, hint, delta, href }: StatTileProps) {
  const DeltaIcon = delta ? deltaIcon[delta.direction] : null;
  const content = (
    <CardContent className="space-y-1">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-3xl font-semibold tracking-tight">{value}</p>
      {delta && DeltaIcon && (
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <DeltaIcon className={cn("size-4", deltaTone(delta))} aria-hidden />
          {delta.text}
        </p>
      )}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </CardContent>
  );

  return (
    <Card
      className={cn(
        href && "transition-colors focus-within:ring-2 hover:bg-muted/50",
      )}
    >
      {href ? (
        <Link href={href} className="outline-none">
          {content}
        </Link>
      ) : (
        content
      )}
    </Card>
  );
}

export function StatTileSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-4 w-36" />
      </CardContent>
    </Card>
  );
}
