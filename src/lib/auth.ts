import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "bm_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours max lifetime per session

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export async function getAdminAuth() {
  return prisma.adminAuth.findUnique({ where: { id: 1 } });
}

export async function hasAdminConfigured(): Promise<boolean> {
  const auth = await getAdminAuth();
  return Boolean(auth);
}

export async function setupAdmin(username: string, password: string) {
  const existing = await getAdminAuth();
  if (existing) {
    throw new Error("Admin account is already configured");
  }
  const cleanUser = username.trim() || "admin";
  if (password.length < 4) {
    throw new Error("Password must be at least 4 characters");
  }
  return prisma.adminAuth.create({
    data: {
      id: 1,
      username: cleanUser,
      passwordHash: hashPassword(password),
      sessionSecret: crypto.randomBytes(32).toString("hex"),
      tokenVersion: 1,
    },
  });
}

export async function verifyLogin(username: string, password: string) {
  const auth = await getAdminAuth();
  if (!auth) return null;
  if (auth.username.toLowerCase() !== username.trim().toLowerCase()) {
    return null;
  }
  if (!verifyPassword(password, auth.passwordHash)) {
    return null;
  }
  return auth;
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string,
  newUsername?: string
) {
  const auth = await getAdminAuth();
  if (!auth) {
    throw new Error("Admin account not configured");
  }
  if (!verifyPassword(currentPassword, auth.passwordHash)) {
    throw new Error("Current password is incorrect");
  }
  if (newPassword.length < 4) {
    throw new Error("New password must be at least 4 characters");
  }
  return prisma.adminAuth.update({
    where: { id: 1 },
    data: {
      username: newUsername?.trim() || auth.username,
      passwordHash: hashPassword(newPassword),
      tokenVersion: { increment: 1 },
    },
  });
}

interface SessionPayload {
  sub: string;
  ver: number;
  exp: number;
}

export function createSessionToken(username: string, tokenVersion: number, secret: string): string {
  const payload: SessionPayload = {
    sub: username,
    ver: tokenVersion,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;

  const auth = await getAdminAuth();
  if (!auth) return null;

  const expectedSig = crypto
    .createHmac("sha256", auth.sessionSecret)
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (payload.exp < Date.now()) return null;
    if (payload.ver !== auth.tokenVersion) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
