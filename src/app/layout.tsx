import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { getCurrentUser } from "@/lib/auth";
import { DESKTOP } from "@/lib/desktop";
import { aiIdentity } from "@/lib/ai/provider";
import { effectiveMode } from "@/lib/mode";
import { logout } from "./auth-actions";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Fraunces({ variable: "--font-display", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "GetPaneled",
  description: "Prepare. Present. Defend. AI-powered research defense practice.",
};

function Logo() {
  return (
    <span className="flex items-center gap-2 text-lg font-semibold tracking-tight">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent-2 to-accent shadow-[0_6px_20px_-6px_rgb(59_130_246/0.9)]">
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="white" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
          <path d="M4 18h16M6 18v-5m4 5V9m4 9v-7m4 7V6" />
        </svg>
      </span>
      <span>Get<span className="text-accent-2">Paneled</span></span>
    </span>
  );
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  const mode = user ? effectiveMode(user.mode) : null;
  // Always visible, so nobody wonders whether content is going to an AI provider.
  const modeBadge = user && (
    <Link href="/settings#mode" title="Change mode in Settings"
      className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs sm:inline-flex ${mode === "ai" ? "border-accent/40 bg-accent/10 text-accent-2" : "border-emerald-400/30 bg-emerald-400/5 text-emerald-300"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${mode === "ai" ? "bg-accent-2" : "bg-emerald-300"}`} aria-hidden />
      {mode === "ai" ? `AI-Enhanced · ${aiIdentity().label}` : "Standard Mode"}
    </Link>
  );
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} ${display.variable} antialiased`}>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 btn">Skip to content</a>
        <header className="sticky top-0 z-40 border-b border-border/70 bg-background/70 backdrop-blur-lg">
          <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link href={user ? "/dashboard" : "/"} aria-label="GetPaneled home"><Logo /></Link>
            {user && DESKTOP ? (
              <div className="flex items-center gap-1 text-sm">
                {modeBadge}
                <Link href="/dashboard" className="rounded-md px-3 py-1.5 text-muted hover:text-foreground">My research</Link>
                <Link href="/settings" className="rounded-md px-3 py-1.5 text-muted hover:text-foreground">Settings</Link>
              </div>
            ) : user ? (
              <div className="flex items-center gap-3 text-sm">
                {modeBadge}
                <Link href="/dashboard" className="rounded-md px-2 py-1 text-muted hover:text-foreground">My research</Link>
                <Link href="/settings" aria-label="Account settings" title={user.email}
                  className="hidden h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold uppercase text-accent-2 hover:ring-2 hover:ring-accent sm:flex">
                  {user.email.slice(0, 2)}
                </Link>
                <Link href="/settings" className="rounded-md px-2 py-1 text-muted hover:text-foreground sm:hidden">Settings</Link>
                <form action={logout}><button className="btn-ghost px-3 py-1.5 text-sm">Log out</button></form>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm">
                <Link href="/login" className="rounded-md px-3 py-1.5 text-muted hover:text-foreground">Log in</Link>
                <Link href="/signup" className="btn px-3 py-1.5 text-sm">Get started</Link>
              </div>
            )}
          </nav>
        </header>
        <main id="main" className="mx-auto max-w-6xl px-4 py-10">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-10 pt-4 text-xs text-muted">
          <p>GetPaneled is a practice and learning tool. It does not predict or guarantee the outcome of a real defense.</p>
          <p className="mt-2 flex gap-4"><Link href="/privacy" className="hover:text-foreground">Privacy</Link><Link href="/terms" className="hover:text-foreground">Terms</Link></p>
        </footer>
      </body>
    </html>
  );
}
