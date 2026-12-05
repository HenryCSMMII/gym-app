"use client";

import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { PlanFormDialog } from "./plan-form-dialog";

export function NewPlanButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        New plan
      </Button>
      <PlanFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
