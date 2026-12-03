import { getSiteEnvironment } from "./runtime";

export type AppRole = "admin" | "teacher" | "homeroom";

export type AuthSession = {
  userId: number;
  username: string;
  name: string;
  email: string;
  nip?: string;
  // Admin bersifat global: tidak terikat satu periode, jadi periode sesi null.
  // Teacher / homeroom tetap terikat satu periode (scope "period").
  academicYear: string | null;
  semester: number | null;
  role: AppRole;
  scope: "global" | "period";
};

const SESSION_COOKIE = "erapor_session";
const PASSWORD_CHANGE_COOKIE = "erapor_password_change";
export const INITIAL_STAFF_PASSWORD = "1234";
const PASSWORD_ITERATIONS = 210000;
const PASSWORD_SALT_BYTES = 16;

type StaffCredentialRow = {
  password_hash?: unknown;
  wajib_ganti_sandi?: unknown;
};

function bytesToBase64(bytes: Uint8Array) {
  let value = "";
  for (const byte of bytes) value += String.fromCharCode(byte);
  return btoa(value);
}

function base64ToBytes(value: string) {
  const raw = atob(value);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

function base64Url(value: Uint8Array | string) {
  const encoded = typeof value === "string"
    ? bytesToBase64(new TextEncoder().encode(value))
    : bytesToBase64(value);
  return encoded.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decodeBase64Url(value: string) {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - value.length % 4) % 4);
  return base64ToBytes(padded);
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(PASSWORD_SALT_BYTES));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt,
    iterations: PASSWORD_ITERATIONS,
  }, key, 256);
  return `pbkdf2$${PASSWORD_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(bits))}`;
}

export async function verifyPassword(password: string, storedHash: string) {
  const [scheme, rawIterations, rawSalt, expected] = storedHash.split("$");
  const iterations = Number(rawIterations);
  if (scheme !== "pbkdf2" || !Number.isInteger(iterations) || iterations < 60000 || !rawSalt || !expected) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt: base64ToBytes(rawSalt),
    iterations,
  }, key, 256);
  const actual = bytesToBase64(new Uint8Array(bits));
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  return difference === 0;
}

export async function verifyStaffPassword(password: string, user: StaffCredentialRow) {
  const storedHash = String(user.password_hash ?? "").trim();
  if (!storedHash) return false;
  return verifyPassword(password, storedHash);
}

export function mustChangePasswordForStaff(user: StaffCredentialRow) {
  const raw = String(user.wajib_ganti_sandi ?? "").trim().toLowerCase();
  if (!String(user.password_hash ?? "").trim()) return true;
  return user.wajib_ganti_sandi === true || raw === "true" || raw === "1";
}

function cookieValue(request: Request, name: string) {
  const cookie = request.headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function sessionSecret() {
  const secret = getSiteEnvironment().SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET minimal 32 karakter wajib dikonfigurasi.");
  }
  return secret;
}

async function sign(value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(sessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return base64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value))));
}

async function signaturesMatch(actual: string, expected: string) {
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  return difference === 0;
}

type SessionUser = Pick<AuthSession, "userId" | "username" | "name" | "email" | "nip">;

export type PasswordChangeSession = SessionUser & Pick<AuthSession, "academicYear" | "semester" | "role">;

export async function createSession(user: SessionUser, academicYear: string | null, semester: number | null, role: AppRole) {
  const payload = base64Url(JSON.stringify({
    ...user,
    academicYear,
    semester,
    role,
    scope: role === "admin" ? "global" : "period",
    expiresAt: Date.now() + 8 * 60 * 60 * 1000,
  }));
  const token = `${payload}.${await sign(payload)}`;
  return {
    cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${8 * 60 * 60}`,
  };
}

export async function createPasswordChangeSession(user: SessionUser, academicYear: string | null, semester: number | null, role: AppRole) {
  const payload = base64Url(JSON.stringify({
    ...user,
    academicYear,
    semester,
    role,
    scope: role === "admin" ? "global" : "period",
    expiresAt: Date.now() + 15 * 60 * 1000,
  }));
  const token = `${payload}.${await sign(payload)}`;
  return {
    cookie: `${PASSWORD_CHANGE_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${15 * 60}`,
  };
}

// Bentuk minimal payload sesi yang ditandatangani. Dipakai bersama oleh sesi
// login dan sesi ganti kata sandi (yang terakhir tidak membawa scope).
type SessionPayload = {
  userId: number;
  username: string;
  name: string;
  email: string;
  nip?: string;
  academicYear: string | null;
  semester: number | null;
  role: AppRole;
  expiresAt: number;
};

function isValidSessionRow(row: SessionPayload): boolean {
  if (!row.userId || !row.username || !row.name || row.expiresAt <= Date.now()) return false;
  if (!(["admin", "teacher", "homeroom"] as string[]).includes(row.role)) return false;
  if (row.role === "admin") {
    // Admin global: periode sesi boleh null. Sesi admin lama yang masih
    // membawa periode tetap diterima dan dinormalisasi menjadi null.
    if (row.academicYear !== null && row.academicYear !== undefined && typeof row.academicYear !== "string") return false;
    if (row.semester !== null && row.semester !== undefined && ![1, 2].includes(row.semester)) return false;
    return true;
  }
  // Teacher / homeroom wajib terikat satu periode yang valid.
  return Boolean(row.academicYear) && typeof row.semester === "number" && [1, 2].includes(row.semester);
}

function normalizeSession(row: SessionPayload): AuthSession {
  const isAdmin = row.role === "admin";
  return {
    userId: row.userId,
    username: row.username,
    name: row.name,
    email: row.email,
    nip: row.nip,
    academicYear: isAdmin ? null : row.academicYear,
    semester: isAdmin ? null : row.semester,
    role: row.role,
    scope: isAdmin ? "global" : "period",
  };
}

export async function getPasswordChangeSession(request: Request): Promise<PasswordChangeSession | null> {
  const token = cookieValue(request, PASSWORD_CHANGE_COOKIE);
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !(await signaturesMatch(signature, await sign(payload)))) return null;
  try {
    const row = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload))) as PasswordChangeSession & { expiresAt: number };
    if (!isValidSessionRow(row)) return null;
    return normalizeSession(row);
  } catch {
    return null;
  }
}

export async function getAuthSession(request: Request): Promise<AuthSession | null> {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !(await signaturesMatch(signature, await sign(payload)))) return null;
  try {
    const row = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload))) as AuthSession & { expiresAt: number };
    if (!isValidSessionRow(row)) return null;
    return normalizeSession(row);
  } catch {
    return null;
  }
}

export async function deleteSession(request: Request) {
  void request;
  return;
}

export const clearSessionCookie = `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
export const clearPasswordChangeCookie = `${PASSWORD_CHANGE_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;