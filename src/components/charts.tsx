// Readiness visuals. One sequential hue (--accent, validated against the dark surface) on a lighter track of
// the same ramp; bands always carry a text label. Every chart has a table view.

/** A single ratio against 100: track is a lighter step of the fill's hue. */
export function Meter({ value, label, thick = false }: { value: number; label: string; thick?: boolean }) {
  return (
    <div role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}
      className={`w-full overflow-hidden rounded-full bg-accent/20 ${thick ? "h-3" : "h-2"}`}>
      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export type MeterRow = { label: string; value: number | null; meta?: string; note?: string };

/** Meter list: name, bar and figure per row, bars aligned. Unassessed rows say so instead of showing zero. */
export function MeterList({ rows, caption }: { rows: MeterRow[]; caption: string }) {
  return (
    <div>
      <ul className="space-y-4" aria-label={caption}>
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,15rem)_1fr_3rem]">
            <span className="text-sm">
              {r.label}
              {r.meta && <span className="ml-2 text-xs text-muted">{r.meta}</span>}
            </span>
            <span className="text-right text-sm font-semibold sm:order-last">{r.value === null ? <span className="font-normal text-muted">n/a</span> : r.value}</span>
            <span className="col-span-2 sm:col-span-1">
              {r.value === null ? (
                <span className="block text-xs italic text-muted">{r.note ?? "Not assessed"}</span>
              ) : (
                <Meter value={r.value} label={`${r.label}: ${r.value} of 100`} />
              )}
            </span>
          </li>
        ))}
      </ul>
      <TableView caption={caption} head={["Dimension", "Score (0–100)"]} rows={rows.map((r) => [r.label + (r.meta ? ` (${r.meta})` : ""), r.value === null ? "Not assessed" : String(r.value)])} />
    </div>
  );
}

export type TrendPoint = { label: string; value: number; current?: boolean };

/** Single-series line of overall readiness across sessions on a fixed 0–100 axis. */
export function TrendLine({ points, caption }: { points: TrendPoint[]; caption: string }) {
  const W = 560, H = 170, L = 34, R = 16, T = 14, B = 26;
  const x = (i: number) => (points.length === 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + ((100 - v) * (H - T - B)) / 100;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const last = points.at(-1)!;
  return (
    <figure>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${caption}. Latest ${last.value}.`}>
          {[0, 50, 100].map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
              <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--muted)" style={{ fontVariantNumeric: "tabular-nums" }}>{t}</text>
            </g>
          ))}
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => (
            <circle key={i} cx={x(i)} cy={y(p.value)} r={p.current ? 5 : 4} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
          ))}
          <text x={Math.min(x(points.length - 1) + 10, W - 4)} y={y(last.value) - 10} textAnchor={points.length > 1 ? "end" : "middle"} fontSize={12} fontWeight={600} fill="var(--foreground)">{last.value}</text>
          {points.length > 1 && (
            <>
              <text x={x(0)} y={H - 6} fontSize={11} fill="var(--muted)">{points[0].label}</text>
              <text x={x(points.length - 1)} y={H - 6} textAnchor="end" fontSize={11} fill="var(--muted)">{last.label}</text>
            </>
          )}
        </svg>
        {/* Hover/focus layer: ≥24px hit areas positioned over each point; CSS-only tooltip. */}
        {points.map((p, i) => (
          <span key={i} tabIndex={0} aria-label={`${p.label}: ${p.value}`}
            className="group absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent"
            style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(p.value) / H) * 100}%` }}>
            <span role="tooltip" className="pointer-events-none absolute bottom-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-xs shadow-xl group-hover:block group-focus:block">
              <span className="block text-sm font-semibold text-foreground">{p.value}</span>
              <span className="text-muted">{p.label}</span>
            </span>
          </span>
        ))}
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <TableView caption={caption} head={["Session", "Readiness"]} rows={points.map((p) => [p.label + (p.current ? " (this session)" : ""), String(p.value)])} />
    </figure>
  );
}

export function TableView({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <details className="mt-3 text-xs">
      <summary className="cursor-pointer text-muted hover:text-foreground">Table view</summary>
      <table className="mt-2 w-full text-left" style={{ fontVariantNumeric: "tabular-nums" }}>
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{head.map((h) => <th key={h} className="border-b border-border py-1.5 font-medium text-muted">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border-b border-border/50 py-1.5">{c}</td>)}</tr>)}</tbody>
      </table>
    </details>
  );
}
