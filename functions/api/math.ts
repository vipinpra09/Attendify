import crypto from "node:crypto";

export const MIN_ATTENDANCE = 75;

export function pct(attended: number, total: number): number | null {
  if (total === 0) return null;
  return Math.round((attended / total) * 1000) / 10;
}

export function isLow(percent: number | null): boolean {
  return percent !== null && percent < MIN_ATTENDANCE;
}

export function classesNeeded(attended: number, total: number): number {
  if (total === 0) return 0;
  const need = Math.ceil((MIN_ATTENDANCE * total - 100 * attended) / (100 - MIN_ATTENDANCE));
  return Math.max(0, need);
}

export function dash(value: number | null): string {
  return value === null ? "—" : String(value);
}

export function uid(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
