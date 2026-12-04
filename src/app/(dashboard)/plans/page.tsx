import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Plans",
};

// Placeholder: la feature plans aún no existe (src/features/plans).
export default function PlansPage() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Plans</h1>
      <p className="text-muted-foreground">Próximamente.</p>
    </div>
  );
}
