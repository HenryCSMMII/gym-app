import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Members",
};

// Placeholder: la feature members se implementará en src/features/members.
// Esta página solo compondrá sus componentes; nada de lógica de negocio aquí.
export default function MembersPage() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
      <p className="text-muted-foreground">Próximamente.</p>
    </div>
  );
}
