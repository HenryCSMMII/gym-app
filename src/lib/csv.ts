/**
 * Genera archivos CSV que Excel y Google Sheets abren bien:
 * - BOM UTF-8 al inicio (sin él, Excel muestra mal acentos y ñ).
 * - Separador coma y saltos de línea CRLF (RFC 4180).
 * - Valores con comas, comillas o saltos de línea entre comillas.
 * - Protección contra inyección de fórmulas: un texto que empieza con
 *   = + - @ (o tab / retorno de carro) se antepone con ' para que la planilla
 *   no lo ejecute (p. ej. un miembro llamado "=HYPERLINK(...)").
 *   Los números (montos) se escriben tal cual.
 */

export type CsvValue = string | number | null | undefined;

const BOM = "﻿";
const FORMULA_START = /^[=+\-@\t\r]/;

function escapeCell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(header: string[], rows: CsvValue[][]): string {
  const lines = [header, ...rows].map((row) => row.map(escapeCell).join(","));
  return BOM + lines.join("\r\n") + "\r\n";
}

/** Centavos → "35.00" (número con 2 decimales, sin símbolo: sumable en Excel). */
export function centsToCsvAmount(cents: number): string {
  return (cents / 100).toFixed(2);
}
