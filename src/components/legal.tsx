import Link from "next/link";
import type { ReactNode } from "react";

export const LEGAL_UPDATED = "November 30, 2026";
export const REPO_URL = "https://github.com/DaRealDB/GetPaneled";

/** Shared layout for the privacy and terms pages: readable line length, plain headings. */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl space-y-4 leading-relaxed text-muted [&_a]:text-accent-2 [&_a]:underline [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_h3]:mt-6 [&_h3]:font-medium [&_h3]:text-foreground [&_li]:mt-1 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-6">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">Legal</p>
      <h1 className="font-display text-3xl font-semibold text-foreground sm:text-4xl">{title}</h1>
      <p className="text-sm">Last updated {LEGAL_UPDATED}</p>
      {children}
      <p className="pt-8 text-sm">
        See also: <Link href="/privacy">Privacy notice</Link> · <Link href="/terms">Terms of use</Link>
      </p>
    </article>
  );
}
