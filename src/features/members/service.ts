/**
 * CAPA: service. Reglas de negocio de los miembros.
 *
 * - El email es único (se guarda en minúsculas, ver schemas.ts).
 * - Un miembro con membresías no se borra: se desactiva, para conservar el historial.
 * - Los miembros nuevos empiezan activos.
 */
import {
  addMonths,
  type IsoDate,
  startOfDayInTimeZone,
  startOfMonth,
} from "@/lib/dates";
import { err, ok, type Result } from "@/lib/result";

import * as repository from "./repository";
import type { Member, MemberStatus } from "./repository";
import {
  MEMBERS_PAGE_SIZE,
  type MemberInput,
  type MembersQuery,
} from "./schemas";

export type { Member, MemberStatus };

export type MemberError = "NOT_FOUND" | "EMAIL_TAKEN" | "HAS_MEMBERSHIPS";

export type MembersPage = {
  members: Member[];
  total: number;
  page: number;
  pageCount: number;
};

const statusByFilter = {
  all: null,
  active: "ACTIVE",
  inactive: "INACTIVE",
} as const satisfies Record<MembersQuery["status"], MemberStatus | null>;

export async function listMembers(query: MembersQuery): Promise<MembersPage> {
  const { members, total } = await repository.findMembers({
    text: query.q,
    status: statusByFilter[query.status],
    skip: (query.page - 1) * MEMBERS_PAGE_SIZE,
    take: MEMBERS_PAGE_SIZE,
  });
  return {
    members,
    total,
    page: query.page,
    pageCount: Math.max(1, Math.ceil(total / MEMBERS_PAGE_SIZE)),
  };
}

export async function getMember(
  id: string,
): Promise<Result<Member, MemberError>> {
  const member = await repository.findMemberById(id);
  return member ? ok(member) : err("NOT_FOUND");
}

/**
 * Las funciones que modifican datos reciben `actorId`: quién hace el cambio
 * (de la sesión; `null` en scripts). Queda en la auditoría.
 */
export async function createMember(
  input: MemberInput,
  actorId: string | null,
): Promise<Result<Member, MemberError>> {
  if (await repository.findMemberByEmail(input.email)) {
    return err("EMAIL_TAKEN");
  }
  return ok(await repository.insertMember(input, actorId));
}

export async function updateMember(
  id: string,
  input: MemberInput,
  actorId: string | null,
): Promise<Result<Member, MemberError>> {
  if (!(await repository.findMemberById(id))) {
    return err("NOT_FOUND");
  }
  if (await repository.findMemberByEmail(input.email, id)) {
    return err("EMAIL_TAKEN");
  }
  return ok(await repository.updateMemberById(id, input, actorId));
}

export async function setMemberStatus(
  id: string,
  status: MemberStatus,
  actorId: string | null,
): Promise<Result<Member, MemberError>> {
  if (!(await repository.findMemberById(id))) {
    return err("NOT_FOUND");
  }
  return ok(await repository.updateMemberStatus(id, status, actorId));
}

export async function deleteMember(
  id: string,
  actorId: string | null,
): Promise<Result<null, MemberError>> {
  const member = await repository.findMemberById(id);
  if (!member) {
    return err("NOT_FOUND");
  }
  if (member.membershipCount > 0) {
    return err("HAS_MEMBERSHIPS");
  }
  await repository.deleteMemberById(id, actorId);
  return ok(null);
}

export type NewMemberStats = {
  thisMonth: number;
  lastMonth: number;
  /** "YYYY-MM-01" del mes anterior (para "vs November"). */
  lastMonthStart: IsoDate;
};

/** Altas del mes actual y del anterior, con los meses de la zona del gimnasio. */
export async function getNewMemberStats(
  today: IsoDate,
  timeZone: string,
): Promise<NewMemberStats> {
  const thisMonthStart = startOfMonth(today);
  const lastMonthStart = addMonths(today, -1);
  const at = (iso: IsoDate) => startOfDayInTimeZone(iso, timeZone);

  const [thisMonth, lastMonth] = await Promise.all([
    repository.countMembersCreatedBetween(
      at(thisMonthStart),
      at(addMonths(today, 1)),
    ),
    repository.countMembersCreatedBetween(
      at(lastMonthStart),
      at(thisMonthStart),
    ),
  ]);
  return { thisMonth, lastMonth, lastMonthStart };
}
