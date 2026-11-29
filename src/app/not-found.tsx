import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <p className="font-mono text-sm text-accent">404</p>
      <h1 className="font-display mt-3 text-3xl font-semibold">We couldn’t find that page.</h1>
      <p className="mt-3 text-muted">It may have been deleted, or it belongs to another account.</p>
      <Link href="/dashboard" className="btn mt-8">Go to dashboard</Link>
    </div>
  );
}
