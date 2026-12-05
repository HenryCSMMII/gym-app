/**
 * CAPA: service. Reglas de negocio de la asistencia.
 *
 * - Solo entra un miembro ACTIVO con una membresía VIGENTE hoy
 *   (inicio ≤ hoy ≤ fin). Si no, se bloquea y se avisa.
 * - Una entrada por miembro y por día (el día del gimnasio, en su zona
 *   horaria): un segundo intento informa la hora de la primera.
 *
 * "Hoy" y la zona horaria se reciben como parámetros (testeable).
 */
import {
  addDays,
  daysBetween,
  type IsoDate,
  startOfDayInTimeZone,
  startOfMonth,
} from "@/lib/dates";
import { ok, type Result } from "@/lib/result";

import * as repository from "./repository";
import type { CheckInRow, MemberAtDesk } from "./repository";

export type { CheckInRow, MemberAtDesk };

/** Membresías que vencen en estos días o menos: recordar renovar. */
export const RENEWAL_REMINDER_DAYS = 7;

export type CheckInError =
  | "NOT_FOUND"
  | "MEMBER_INACTIVE"
  | "NO_ACTIVE_MEMBERSHIP"
  | "ALREADY_CHECKED_IN";

export type CheckInSuccess = {
  memberName: string;
  checkedInAt: Date;
  planName: string;
  /** Días que le quedan a la membresía (0 = vence hoy). */
  daysLeft: number;
};

/** Como Result, pero el duplicado informa a qué hora fue la primera entrada. */
export type CheckInResult =
  | Result<CheckInSuccess, Exclude<CheckInError, "ALREADY_CHECKED_IN">>
  | { ok: false; error: "ALREADY_CHECKED_IN"; checkedInAt: Date };

/** [inicio, fin) del día `today` en la zona del gimnasio. */
export function dayBounds(today: IsoDate, timeZone: string) {
  return {
    start: startOfDayInTimeZone(today, timeZone),
    end: startOfDayInTimeZone(addDays(today, 1), timeZone),
  };
}

export async function searchMembersAtDesk(
  text: string,
  today: IsoDate,
  timeZone: string,
): Promise<MemberAtDesk[]> {
  if (!text.trim()) return [];
  return repository.searchMembersAtDesk(
    text,
    today,
    dayBounds(today, timeZone).start,
  );
}

export async function checkIn(
  memberId: string,
  actorId: string,
  today: IsoDate,
  timeZone: string,
): Promise<CheckInResult> {
  const member = await repository.findMemberAtDesk(
    memberId,
    today,
    dayBounds(today, timeZone).start,
  );
  if (!member) return { ok: false, error: "NOT_FOUND" };
  if (!member.isActive) return { ok: false, error: "MEMBER_INACTIVE" };
  if (!member.currentMembership) {
    return { ok: false, error: "NO_ACTIVE_MEMBERSHIP" };
  }
  if (member.checkedInTodayAt) {
    return {
      ok: false,
      error: "ALREADY_CHECKED_IN",
      checkedInAt: member.checkedInTodayAt,
    };
  }

  const { checkedInAt } = await repository.insertCheckIn(memberId, actorId);
  return ok({
    memberName: member.name,
    checkedInAt,
    planName: member.currentMembership.planName,
    daysLeft: daysBetween(today, member.currentMembership.endDate),
  });
}

export function getCheckInsOfDay(
  today: IsoDate,
  timeZone: string,
): Promise<CheckInRow[]> {
  const { start, end } = dayBounds(today, timeZone);
  return repository.findCheckInsBetween(start, end);
}

/** Entradas de hoy y de ayer (dashboard). */
export async function getCheckInStats(
  today: IsoDate,
  timeZone: string,
): Promise<{ today: number; yesterday: number }> {
  const todayBounds = dayBounds(today, timeZone);
  const yesterdayStart = startOfDayInTimeZone(addDays(today, -1), timeZone);
  const [todayCount, yesterdayCount] = await Promise.all([
    repository.countCheckInsBetween(todayBounds.start, todayBounds.end),
    repository.countCheckInsBetween(yesterdayStart, todayBounds.start),
  ]);
  return { today: todayCount, yesterday: yesterdayCount };
}

export const RECENT_VISITS = 10;

/** Últimas visitas de un miembro y cuántas lleva en el mes. */
export function getMemberVisits(
  memberId: string,
  today: IsoDate,
  timeZone: string,
): Promise<{ recent: Date[]; countSince: number }> {
  return repository.findMemberVisits(
    memberId,
    startOfDayInTimeZone(startOfMonth(today), timeZone),
    RECENT_VISITS,
  );
}
