"use client";

import { PrinterIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Abre el diálogo de impresión (desde ahí también se guarda como PDF). */
export function PrintButton() {
  return (
    <Button onClick={() => window.print()} className="print:hidden">
      <PrinterIcon data-icon="inline-start" />
      Print
    </Button>
  );
}
