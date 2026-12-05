import { describe, expect, it } from "vitest";

import { centsToCsvAmount, toCsv } from "./csv";

const BOM = "﻿";

describe("toCsv", () => {
  it("empieza con BOM y usa CRLF", () => {
    expect(toCsv(["a", "b"], [["1", 2]])).toBe(`${BOM}a,b\r\n1,2\r\n`);
  });

  it("entrecomilla comas, comillas y saltos de línea", () => {
    expect(toCsv(["x"], [["Pérez, Ana"], ['Say "hi"'], ["two\nlines"]])).toBe(
      `${BOM}x\r\n"Pérez, Ana"\r\n"Say ""hi"""\r\n"two\nlines"\r\n`,
    );
  });

  it("vacía null y undefined", () => {
    expect(toCsv(["a", "b"], [[null, undefined]])).toBe(`${BOM}a,b\r\n,\r\n`);
  });

  it.each(['=HYPERLINK("x")', "+1", "-2", "@SUM(A1)", "\tx"])(
    "neutraliza la fórmula %j",
    (value) => {
      const csv = toCsv(["x"], [[value]]);
      expect(csv.split("\r\n")[1]).toMatch(/^"?'/);
    },
  );

  it("no altera los números (aunque sean negativos)", () => {
    expect(toCsv(["n"], [[-5]])).toBe(`${BOM}n\r\n-5\r\n`);
  });
});

describe("centsToCsvAmount", () => {
  it("usa punto y 2 decimales", () => {
    expect(centsToCsvAmount(3550)).toBe("35.50");
    expect(centsToCsvAmount(0)).toBe("0.00");
  });
});
