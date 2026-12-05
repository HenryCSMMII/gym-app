import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import { getReceipt, recordPayment, voidPayment } from "./service";

// El service se testea sin base de datos: reemplazamos el repository por mocks.
vi.mock("./repository", () => ({
  findPaymentsByMemberId: vi.fn(),
  findMembershipBalance: vi.fn(),
  insertPayment: vi.fn(),
  findPaymentStatus: vi.fn(),
  markPaymentVoided: vi.fn(),
  findReceipt: vi.fn(),
}));

const repo = vi.mocked(repository);
const ACTOR = "user_reception";
const cash = { amountCents: 1500, method: "CASH" as const, note: undefined };

beforeEach(() => {
  vi.resetAllMocks();
});

describe("recordPayment", () => {
  it("registra un cobro parcial y devuelve el saldo restante", async () => {
    repo.findMembershipBalance.mockResolvedValue({
      priceCents: 3500,
      paidCents: 1000,
    });
    repo.insertPayment.mockResolvedValue({ id: "pay_1", receiptNumber: 12 });

    const result = await recordPayment("ms_1", cash, ACTOR);

    expect(result).toEqual({
      ok: true,
      data: { id: "pay_1", receiptNumber: 12, balanceCents: 1000 },
    });
    expect(repo.insertPayment).toHaveBeenCalledWith({
      membershipId: "ms_1",
      amountCents: 1500,
      method: "CASH",
      recordedById: ACTOR,
    });
  });

  it("permite saldar exactamente lo que falta", async () => {
    repo.findMembershipBalance.mockResolvedValue({
      priceCents: 3500,
      paidCents: 2000,
    });
    repo.insertPayment.mockResolvedValue({ id: "pay_2", receiptNumber: 13 });

    expect(await recordPayment("ms_1", cash, ACTOR)).toMatchObject({
      ok: true,
      data: { balanceCents: 0 },
    });
  });

  it("no cobra más que el saldo", async () => {
    repo.findMembershipBalance.mockResolvedValue({
      priceCents: 3500,
      paidCents: 2500,
    });

    expect(await recordPayment("ms_1", cash, ACTOR)).toEqual({
      ok: false,
      error: "OVERPAYMENT",
    });
    expect(repo.insertPayment).not.toHaveBeenCalled();
  });

  it("no cobra una membresía ya saldada", async () => {
    repo.findMembershipBalance.mockResolvedValue({
      priceCents: 3500,
      paidCents: 3500,
    });

    expect(await recordPayment("ms_1", cash, ACTOR)).toEqual({
      ok: false,
      error: "NO_BALANCE",
    });
  });

  it("devuelve NOT_FOUND si la membresía no existe", async () => {
    repo.findMembershipBalance.mockResolvedValue(null);

    expect(await recordPayment("missing", cash, ACTOR)).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });
});

describe("voidPayment", () => {
  it("anula un pago con su motivo y quién lo anuló", async () => {
    repo.findPaymentStatus.mockResolvedValue({
      id: "pay_1",
      receiptNumber: 7,
      voided: false,
    });

    expect(await voidPayment("pay_1", "Wrong amount", "owner_1")).toEqual({
      ok: true,
      data: { receiptNumber: 7 },
    });
    expect(repo.markPaymentVoided).toHaveBeenCalledWith(
      "pay_1",
      "Wrong amount",
      "owner_1",
    );
  });

  it("no anula dos veces", async () => {
    repo.findPaymentStatus.mockResolvedValue({
      id: "pay_1",
      receiptNumber: 7,
      voided: true,
    });

    expect(await voidPayment("pay_1", "Again", "owner_1")).toEqual({
      ok: false,
      error: "ALREADY_VOIDED",
    });
    expect(repo.markPaymentVoided).not.toHaveBeenCalled();
  });

  it("devuelve NOT_FOUND si el pago no existe", async () => {
    repo.findPaymentStatus.mockResolvedValue(null);

    expect(await voidPayment("missing", "Reason", "owner_1")).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });
});

describe("getReceipt", () => {
  it("devuelve NOT_FOUND si el pago no existe", async () => {
    repo.findReceipt.mockResolvedValue(null);

    expect(await getReceipt("missing")).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });
});
