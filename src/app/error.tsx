"use client";
import Link from "next/link";

// Shown for unexpected server/client errors. Message is generic in production; digest helps match server logs.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">Something went wrong</p>
      <h1 className="font-display mt-3 text-3xl font-semibold">The panel stepped out for a moment.</h1>
      <p className="mt-3 text-muted">{error.message && !error.message.includes("Server Components") ? error.message : "An unexpected error occurred. Your saved work is safe."}</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-muted">Reference: {error.digest}</p>}
      <div className="mt-8 flex justify-center gap-3">
        <button onClick={reset} className="btn">Try again</button>
        <Link href="/dashboard" className="btn-ghost">Go to dashboard</Link>
      </div>
    </div>
  );
}
