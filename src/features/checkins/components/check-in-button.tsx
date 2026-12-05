"use client";

import { LogInIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { checkInAction } from "../actions";

export function CheckInButton({
  memberId,
  memberName,
}: {
  memberId: string;
  memberName: string;
}) {
  const [pending, startTransition] = useTransition();

  function checkIn() {
    startTransition(async () => {
      const result = await checkInAction(memberId);
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <Button
      size="sm"
      onClick={checkIn}
      disabled={pending}
      aria-label={`Check in ${memberName}`}
    >
      <LogInIcon data-icon="inline-start" />
      {pending ? "Checking in…" : "Check in"}
    </Button>
  );
}
