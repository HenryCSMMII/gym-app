"use client";

import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { MemberFormDialog } from "./member-form-dialog";

export function NewMemberButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        Add member
      </Button>
      <MemberFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
