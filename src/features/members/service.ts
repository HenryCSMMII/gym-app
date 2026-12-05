/**
 * CAPA: service. Reglas de negocio de los miembros.
 *
 * - El email es único (se guarda en minúsculas, ver schemas.ts).
 * - Un miembro con membresías no se borra: se desactiva, para conservar el historial.
 * - Los miembros nuevos empiezan activos.
 */
import { err, ok, type Result } from "@/lib/result";

import * as repository from "./repository";
import type { Member, MemberMembership, MemberStatus } from "./repository";
import {
  MEMBERS_PAGE_SIZE,
  type MemberInput,
  type MembersQuery,
} from "./schemas";

export type { Member, MemberMembership, MemberStatus };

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

export async function getMemberWithMemberships(
  id: string,
): Promise<
  Result<{ member: Member; memberships: MemberMembership[] }, MemberError>
> {
  const member = await repository.findMemberById(id);
  if (!member) {
    return err("NOT_FOUND");
  }
  const memberships = await repository.findMembershipsByMemberId(id);
  return ok({ member, memberships });
}

export async function createMember(
  input: MemberInput,
): Promise<Result<Member, MemberError>> {
  if (await repository.findMemberByEmail(input.email)) {
    return err("EMAIL_TAKEN");
  }
  return ok(await repository.insertMember(input));
}

export async function updateMember(
  id: string,
  input: MemberInput,
): Promise<Result<Member, MemberError>> {
  if (!(await repository.findMemberById(id))) {
    return err("NOT_FOUND");
  }
  if (await repository.findMemberByEmail(input.email, id)) {
    return err("EMAIL_TAKEN");
  }
  return ok(await repository.updateMemberById(id, input));
}

export async function setMemberStatus(
  id: string,
  status: MemberStatus,
): Promise<Result<Member, MemberError>> {
  if (!(await repository.findMemberById(id))) {
    return err("NOT_FOUND");
  }
  return ok(await repository.updateMemberStatus(id, status));
}

export async function deleteMember(
  id: string,
): Promise<Result<null, MemberError>> {
  const member = await repository.findMemberById(id);
  if (!member) {
    return err("NOT_FOUND");
  }
  if (member.membershipCount > 0) {
    return err("HAS_MEMBERSHIPS");
  }
  await repository.deleteMemberById(id);
  return ok(null);
}
