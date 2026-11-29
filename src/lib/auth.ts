import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { DESKTOP } from "./desktop";

const LOCAL_EMAIL = "you@this-computer";

const COOKIE = "gp_session";
const SESSION_DAYS = 14;

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } }); // prune this user's expired sessions
  await db.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function getCurrentUser() {
  // Desktop app: one person per install, so no login. The server listens on 127.0.0.1 only, and the app window carries a
  // per-launch secret cookie so other local programs and web pages (DNS rebinding) can't use the API.
  if (DESKTOP) {
    const secret = process.env.GP_DESKTOP_TOKEN;
    if (!secret || (await cookies()).get("gp_desktop")?.value !== secret) return null;
    const select = { id: true, email: true, name: true, mode: true } as const;
    const where = { email: LOCAL_EMAIL };
    // Layout and page call this in parallel on first launch; if both try to create, the loser reads the winner's row.
    return (
      (await db.user.findUnique({ where, select })) ??
      (await db.user.create({ data: { email: LOCAL_EMAIL, passwordHash: "!desktop" }, select }).catch(() => db.user.findUniqueOrThrow({ where, select })))
    );
  }
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, email: true, name: true, mode: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  store.delete(COOKIE);
}
