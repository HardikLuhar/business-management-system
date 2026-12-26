import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { NextRequest } from "next/server";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "bm_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours max lifetime per session

export const USER_ROLES = ["Admin", "Owner", "NormalUser"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface SessionPayload {
  uid: number;
  sub: string;
  role: UserRole;
  displayName: string;
  ver: number;
  exp: number;
}

export function isValidRole(role: unknown): role is UserRole {
  return typeof role === "string" && (USER_ROLES as readonly string[]).includes(role);
}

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

/** Reuses AdminAuth.sessionSecret (creating one if absent) for HMAC session signing. */
export async function getSessionSecret(): Promise<string | null> {
  const auth = await prisma.adminAuth.findUnique({ where: { id: 1 } });
  return auth?.sessionSecret || null;
}

export async function getAdminAuth() {
  return prisma.adminAuth.findUnique({ where: { id: 1 } });
}

export async function hasAdminConfigured(): Promise<boolean> {
  const userCount = await prisma.user.count();
  if (userCount > 0) return true;
  const auth = await getAdminAuth();
  return Boolean(auth);
}

/** Creates the first Admin user (and initializes AdminAuth signing secret) on fresh install. */
export async function setupAdmin(username: string, password: string, displayName?: string) {
  const userCount = await prisma.user.count();
  const existingAdmin = await getAdminAuth();
  if (userCount > 0 || existingAdmin) {
    throw new Error("Admin account is already configured");
  }

  const cleanUser = username.trim() || "admin";
  if (password.length < 4) {
    throw new Error("Password must be at least 4 characters");
  }

  const passwordHash = hashPassword(password);
  const sessionSecret = crypto.randomBytes(32).toString("hex");

  const [adminAuth, user] = await prisma.$transaction([
    prisma.adminAuth.create({
      data: {
        id: 1,
        username: cleanUser,
        passwordHash,
        sessionSecret,
        tokenVersion: 1,
      },
    }),
    prisma.user.create({
      data: {
        username: cleanUser,
        displayName: (displayName || cleanUser).trim(),
        passwordHash,
        role: "Admin",
        isActive: true,
        tokenVersion: 1,
      },
    }),
  ]);

  return { user, sessionSecret: adminAuth.sessionSecret };
}

/** Authenticates an active user by username and password (case-insensitive username). */
export async function verifyLogin(username: string, password: string) {
  const target = username.trim().toLowerCase();
  if (!target || !password) return null;

  // Ensure session signing secret exists
  const adminAuth = await getAdminAuth();
  if (!adminAuth) return null;

  const allUsers = await prisma.user.findMany();
  let user = allUsers.find((u) => u.username.toLowerCase() === target) || null;

  // Legacy fallback: if User table was somehow empty, match AdminAuth and sync once
  if (!user && allUsers.length === 0 && adminAuth.username.toLowerCase() === target) {
    if (!verifyPassword(password, adminAuth.passwordHash)) return null;
    user = await prisma.user.create({
      data: {
        username: adminAuth.username,
        displayName: adminAuth.username,
        passwordHash: adminAuth.passwordHash,
        role: "Admin",
        isActive: true,
        tokenVersion: adminAuth.tokenVersion,
      },
    });
    return { user, sessionSecret: adminAuth.sessionSecret };
  }

  if (!user || !user.isActive) return null;
  if (!verifyPassword(password, user.passwordHash)) return null;

  return { user, sessionSecret: adminAuth.sessionSecret };
}

/** Changes the currently signed-in user's password (and optional username/displayName). */
export async function changeUserPassword(
  userId: number,
  currentPassword: string,
  newPassword: string,
  newUsername?: string
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) {
    throw new Error("User account not found");
  }
  if (!verifyPassword(currentPassword, user.passwordHash)) {
    throw new Error("Current password is incorrect");
  }
  if (newPassword.length < 4) {
    throw new Error("New password must be at least 4 characters");
  }

  const cleanUsername = newUsername?.trim() || user.username;
  if (cleanUsername.toLowerCase() !== user.username.toLowerCase()) {
    const allUsers = await prisma.user.findMany({ select: { id: true, username: true } });
    if (allUsers.some((u) => u.id !== userId && u.username.toLowerCase() === cleanUsername.toLowerCase())) {
      throw new Error("That username is already taken");
    }
  }

  const newHash = hashPassword(newPassword);
  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      username: cleanUsername,
      passwordHash: newHash,
      tokenVersion: { increment: 1 },
    },
  });

  const adminAuth = await getAdminAuth();
  if (!adminAuth) {
    throw new Error("Signing secret missing");
  }

  // Keep AdminAuth row in sync if id=1 Admin updated credentials
  if (userId === 1 && user.role === "Admin") {
    await prisma.adminAuth
      .update({
        where: { id: 1 },
        data: {
          username: updated.username,
          passwordHash: updated.passwordHash,
          tokenVersion: updated.tokenVersion,
        },
      })
      .catch(() => {});
  }

  return { user: updated, sessionSecret: adminAuth.sessionSecret };
}

/** Creates an HMAC-SHA256 signed session token (usable in Cookie OR Authorization: Bearer). */
export function createSessionToken(
  user: { id: number; username: string; role: string; displayName?: string; tokenVersion: number },
  secret: string
): string {
  const payload: SessionPayload = {
    uid: user.id,
    sub: user.username,
    role: isValidRole(user.role) ? user.role : "NormalUser",
    displayName: user.displayName || user.username,
    ver: user.tokenVersion,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

/** Verifies a signed token against the live User record (active status, role, tokenVersion). */
export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;

  const secret = await getSessionSecret();
  if (!secret) return null;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const raw = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<SessionPayload>;
    if (!raw.exp || raw.exp < Date.now()) return null;

    // Look up live User (handles both new uid tokens and legacy single-admin tokens)
    const user = raw.uid
      ? await prisma.user.findUnique({ where: { id: raw.uid } })
      : raw.sub
      ? await prisma.user.findUnique({ where: { username: raw.sub } })
      : null;

    if (!user || !user.isActive) return null;
    if (raw.ver !== user.tokenVersion) return null;

    return {
      uid: user.id,
      sub: user.username,
      role: isValidRole(user.role) ? user.role : "NormalUser",
      displayName: user.displayName || user.username,
      ver: user.tokenVersion,
      exp: raw.exp,
    };
  } catch {
    return null;
  }
}

/** Extracts bearer token from Authorization header (future mobile app ready). */
function extractBearerToken(authHeader: string | null): string | undefined {
  if (!authHeader) return undefined;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || undefined;
}

/** Resolves session from Request (Bearer header first, then session cookie). */
export async function getSessionFromRequest(request: NextRequest | Request): Promise<SessionPayload | null> {
  const bearer = extractBearerToken(request.headers.get("authorization"));
  if (bearer) {
    return verifySessionToken(bearer);
  }
  if ("cookies" in request && typeof request.cookies?.get === "function") {
    return verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  }
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`));
  return verifySessionToken(match ? decodeURIComponent(match[1]) : undefined);
}

/** Resolves session inside Next.js App Router route handlers/server components. */
export async function getCurrentSession(): Promise<SessionPayload | null> {
  try {
    const hdrs = await headers();
    const bearer = extractBearerToken(hdrs.get("authorization"));
    if (bearer) {
      return verifySessionToken(bearer);
    }
  } catch {
    /* ignore outside request context */
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
