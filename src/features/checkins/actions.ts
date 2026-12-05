"use server";

/**
 * CAPA: actions. Registrar la entrada de un miembro.
 * Cada función exportada es un endpoint POST público: primero se autoriza
 * (sesión + permiso del rol) y después se valida TODO.
 */
import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-state";
import { authorize } from "@/lib/auth/session";
import { todayInTimeZone } from "@/lib/dates";
import { env } from "@/lib/env";
import { formatTimeInTimeZone } from "@/lib/format";

import { memberIdSchema } from "./schemas";
import * as service from "./service";
import { RENEWAL_REMINDER_DAYS } from "./service";

function endsIn(daysLeft: number) {
  if (daysLeft === 0) return "membership ends today";
  return `membership ends in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;
}

export async function checkInAction(memberId: string): Promise<ActionResult> {
  const auth = await authorize("checkins:record");
  if (!auth.ok) return { ok: false, message: auth.message };

  const id = memberIdSchema.safeParse(memberId);
  if (!id.success) return { ok: false, message: "Invalid request." };

  const today = todayInTimeZone(env.APP_TIME_ZONE);
  const result = await service.checkIn(
    id.data,
    auth.user.id,
    today,
    env.APP_TIME_ZONE,
  );

  if (!result.ok) {
    switch (result.error) {
      case "NOT_FOUND":
        return { ok: false, message: "This member no longer exists." };
      case "MEMBER_INACTIVE":
        return {
          ok: false,
          message: "This member is inactive. Reactivate them first.",
        };
      case "NO_ACTIVE_MEMBERSHIP":
        return {
          ok: false,
          message: "No active membership. Renew it before checking in.",
        };
      case "ALREADY_CHECKED_IN":
        return {
          ok: false,
          message: `Already checked in today at ${formatTimeInTimeZone(result.checkedInAt, env.APP_TIME_ZONE)}.`,
        };
    }
  }

  revalidatePath("/check-in");
  revalidatePath("/members", "layout");
  revalidatePath("/reports");
  revalidatePath("/");
  const { memberName, daysLeft } = result.data;
  const reminder =
    daysLeft <= RENEWAL_REMINDER_DAYS ? " Remind them to renew." : "";
  return {
    ok: true,
    message: `${memberName} checked in · ${endsIn(daysLeft)}.${reminder}`,
  };
}
