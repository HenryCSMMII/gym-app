import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import type { Receipt } from "./repository";
import { getReceipt } from "./service";

// El service se testea sin base de datos: reemplazamos el repository por mocks.
vi.mock("./repository", () => ({
  findPaymentsByMemberId: vi.fn(),
  findReceipt: vi.fn(),
}));

const repo = vi.mocked(repository);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("getReceipt", () => {
  it("devuelve el recibo si existe", async () => {
    const receipt = { id: "pay_1", receiptNumber: 3 } as Receipt;
    repo.findReceipt.mockResolvedValue(receipt);

    expect(await getReceipt("pay_1")).toEqual({ ok: true, data: receipt });
  });

  it("devuelve NOT_FOUND si el pago no existe", async () => {
    repo.findReceipt.mockResolvedValue(null);

    expect(await getReceipt("missing")).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });
});
