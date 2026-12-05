import { cn } from "@/lib/utils";

/**
 * Isotipo de Gym App: una "G" cuyo travesaño termina en un disco de pesas.
 *
 * Usa los colores del tema (--primary / --primary-foreground), así que sigue
 * automáticamente cualquier cambio de color en globals.css. La versión
 * estática para el favicon está en src/app/icon.svg.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className={cn("size-8 shrink-0", className)}
    >
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path
        d="M22.4 9.6A8.5 8.5 0 1 0 24.5 16H17M17 12.5v7"
        fill="none"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary-foreground"
      />
    </svg>
  );
}

/** Isotipo + nombre de la app. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight">Gym App</span>
    </span>
  );
}
