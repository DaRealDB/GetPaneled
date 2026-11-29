"use server";
import { DESKTOP } from "@/lib/desktop";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { createSession, destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { audit, db } from "@/lib/db";
import { LIMITS, rateLimit, tooMany } from "@/lib/rate-limit";
import { deleteProjectFiles } from "@/lib/storage";

export type FormState = { error?: string } | undefined;

const credentials = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
}

export async function signup(_: FormState, form: FormData): Promise<FormState> {
  if (DESKTOP) return { error: "Not used in the desktop app." };
  const limit = rateLimit(`signup:${await clientIp()}`, LIMITS.signup);
  if (!limit.ok) return { error: tooMany(limit.retryAfterSec) };
  const parsed = credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password } = parsed.data;
  if (await db.user.findUnique({ where: { email } })) return { error: "An account with this email already exists." };
  const user = await db.user.create({ data: { email, passwordHash: await hashPassword(password) } });
  await audit(user.id, "user.signup");
  await createSession(user.id);
  redirect("/dashboard");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  if (DESKTOP) return { error: "Not used in the desktop app." };
  const parsed = credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Invalid email or password." };
  // Throttle by IP and by account, so neither spraying one password nor hammering one account works.
  for (const key of [`login-ip:${await clientIp()}`, `login-email:${parsed.data.email}`]) {
    const limit = rateLimit(key, LIMITS.login);
    if (!limit.ok) return { error: tooMany(limit.retryAfterSec) };
  }
  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    await audit(user?.id ?? null, "user.login_failed");
    return { error: "Invalid email or password." };
  }
  await audit(user.id, "user.login");
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function logoutEverywhere() {
  const user = await requireUser();
  await db.session.deleteMany({ where: { userId: user.id } });
  await audit(user.id, "user.logout_all");
  await destroySession();
  redirect("/login");
}

export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const full = await db.user.findUniqueOrThrow({ where: { id: user.id }, include: { projects: { select: { id: true } } } });
  if (!(await verifyPassword(String(form.get("password") ?? ""), full.passwordHash))) return { error: "Incorrect password." };
  // Files first: if the DB delete then fails the user can retry, instead of leaving orphaned private files.
  for (const p of full.projects) await deleteProjectFiles(p.id);
  await db.user.delete({ where: { id: user.id } }); // cascades projects, manuscripts, sessions, reports
  await audit(null, "user.delete", user.id);
  await destroySession();
  redirect("/");
}
