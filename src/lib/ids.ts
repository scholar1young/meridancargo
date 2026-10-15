import { randomBytes } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars

function randomString(len: number) {
  const b = randomBytes(len);
  let s = "";
  for (let i = 0; i < len; i++) s += ALPHABET[b[i] % ALPHABET.length];
  return s;
}

function checkChar(body: string) {
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum += (ALPHABET.indexOf(body[i]) + 1) * (i + 1);
  return ALPHABET[sum % ALPHABET.length];
}

/** MER-2026-XXXXXXXC  (7 random chars + 1 check character) */
export function generateTrackingNumber(date = new Date()) {
  const body = randomString(7);
  return `MER-${date.getFullYear()}-${body}${checkChar(body)}`;
}

export function isValidTrackingFormat(value: string) {
  const m = /^MER-(\d{4})-([A-Z0-9]{8})$/.exec(value);
  if (!m) return false;
  const body = m[2].slice(0, 7);
  return checkChar(body) === m[2][7];
}

export function normalizeTracking(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

/** Generic document reference: QT-260315-7KQ2M */
export function generateReference(prefix: string, date = new Date()) {
  const y = String(date.getFullYear()).slice(2);
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${prefix}-${y}${m}${d}-${randomString(5)}`;
}

export function generateAccountNumber() {
  const b = randomBytes(4).readUInt32BE(0);
  return `MC-${String(100000 + (b % 900000))}`;
}
