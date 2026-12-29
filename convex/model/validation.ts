import { ConvexError } from "convex/values";
import { isTimeZone } from "./time";

// 10 million euros; keeps all sums far inside the safe integer range.
const MAX_AMOUNT_CENTS = 1_000_000_000;

export function requireAmount(cents: number): number {
  if (!Number.isInteger(cents) || cents <= 0 || cents > MAX_AMOUNT_CENTS) {
    throw new ConvexError("Bitte gib einen gültigen Betrag ein.");
  }
  return cents;
}

export function requireText(value: string, label: string, max = 100): string {
  const text = value.trim();
  if (text === "") throw new ConvexError(`${label} darf nicht leer sein.`);
  return limitText(text, label, max);
}

export function optionalText(
  value: string | undefined,
  label: string,
  max = 2000,
): string | undefined {
  const text = value?.trim();
  return text ? limitText(text, label, max) : undefined;
}

function limitText(text: string, label: string, max: number): string {
  if (text.length > max) {
    throw new ConvexError(`${label} darf höchstens ${max} Zeichen lang sein.`);
  }
  return text;
}

/** Checks for a real calendar day in the form "YYYY-MM-DD". */
export function requireDate(value: string, label: string): string {
  const time = Date.parse(`${value}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(time) ||
    new Date(time).toISOString().slice(0, 10) !== value
  ) {
    throw new ConvexError(`${label} ist kein gültiges Datum.`);
  }
  return value;
}

/** Checks for the form "YYYY-MM-DDTHH:mm". */
export function requireDateTime(value: string, label: string): string {
  const [date, time, ...rest] = value.split("T");
  if (rest.length > 0 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time ?? "")) {
    throw new ConvexError(`${label} ist kein gültiger Zeitpunkt.`);
  }
  requireDate(date, label);
  return value;
}

export function requireTimeZone(value: string): string {
  if (!isTimeZone(value)) throw new ConvexError("Unbekannte Zeitzone.");
  return value;
}
