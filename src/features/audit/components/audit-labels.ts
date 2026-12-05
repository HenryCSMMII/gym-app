/**
 * Textos de la auditoría para la UI (en inglés): nombre de cada acción, de
 * cada campo y formato de sus valores. Funciones puras: las usan Server
 * Components y los tests.
 */
import {
  AUDIT_ACTIONS,
  type AuditAction,
  type AuditEntityType,
  type AuditValue,
} from "@/lib/audit";
import { fromIsoDate, isIsoDate } from "@/lib/dates";
import { formatCents, formatDate, formatDays } from "@/lib/format";
import { type PaymentMethod, paymentMethodLabels } from "@/lib/payment-methods";

export const actionLabels: Record<AuditAction, string> = {
  "member.created": "Member added",
  "member.updated": "Member edited",
  "member.deactivated": "Member deactivated",
  "member.reactivated": "Member reactivated",
  "member.deleted": "Member deleted",
  "plan.created": "Plan created",
  "plan.updated": "Plan edited",
  "plan.activated": "Plan activated",
  "plan.deactivated": "Plan deactivated",
  "plan.deleted": "Plan deleted",
  "membership.assigned": "Membership assigned",
  "membership.cancelled": "Membership cancelled",
  "checkin.recorded": "Checked in",
  "user.created": "User added",
  "user.role_changed": "Role changed",
  "user.deactivated": "User deactivated",
  "user.reactivated": "User reactivated",
  "user.password_reset": "Password changed",
};

/** Para el filtro "Type" de /audit. */
export const entityTypeLabels: Record<AuditEntityType, string> = {
  member: "Members",
  plan: "Plans",
  membership: "Memberships",
  checkin: "Check-ins",
  user: "Users",
};

function isAuditAction(action: string): action is AuditAction {
  return (AUDIT_ACTIONS as readonly string[]).includes(action);
}

/** Nombre de la acción; una desconocida (de otra versión) se muestra tal cual. */
export function actionLabel(action: string): string {
  return isAuditAction(action) ? actionLabels[action] : action;
}

const fieldLabels: Record<string, string> = {
  firstName: "First name",
  lastName: "Last name",
  email: "Email",
  phone: "Phone",
  name: "Name",
  role: "Role",
  plan: "Plan",
  priceCents: "Price",
  listPriceCents: "Plan price",
  durationDays: "Duration",
  startDate: "Starts",
  endDate: "Ends",
  method: "Payment",
  receiptNumber: "Receipt",
  reason: "Reason",
  voidedAmountCents: "Voided payment",
};

export function fieldLabel(field: string): string {
  return fieldLabels[field] ?? field;
}

const roleLabels: Record<string, string> = { owner: "Owner", staff: "Staff" };

/** Valor legible: dinero, días, fechas, métodos de pago y roles. */
export function formatAuditValue(field: string, value: AuditValue): string {
  if (value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    if (field.endsWith("Cents")) return formatCents(value);
    if (field === "durationDays") return formatDays(value);
    if (field === "receiptNumber") return `#${value}`;
    return String(value);
  }
  if ((field === "startDate" || field === "endDate") && isIsoDate(value)) {
    return formatDate(fromIsoDate(value));
  }
  if (field === "method" && value in paymentMethodLabels) {
    return paymentMethodLabels[value as PaymentMethod];
  }
  if (field === "role") return roleLabels[value] ?? value;
  return value;
}

/**
 * Descuento de una membresía asignada (precio del plan − cobrado), en
 * centavos. 0 si se cobró el precio del plan o más.
 */
export function discountCents(
  values: Record<string, AuditValue> | undefined,
): number {
  const price = values?.priceCents;
  const list = values?.listPriceCents;
  if (typeof price !== "number" || typeof list !== "number") return 0;
  return Math.max(0, list - price);
}
