import { useEffect, useState } from "react";
import { fmtDay, toneForPctLabel, type SubjectSummary, type TrendPoint } from "./chartUtils";
import { cn } from "./ui";

/* ---------- Present vs Absent donut ---------- */
export function Donut({ present, absent, size = 180 }: { present: number; absent: number; size?: number }) {
  const total = present + absent;
  const pPct = total === 0 ? 0 : (present / total) * 100;
  const stroke = 20;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [off, setOff] = useState(c);
  useEffect(() => {
    const t = setTimeout(() => setOff(c - (c * pPct) / 100), 90);
    return () => clearTimeout(t);
  }, [pPct, c]);

  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 drop-shadow-[0_4px_12px_rgba(23,165,107,0.12)]">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-bad-100)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-ok-500)"
          strokeWidth={stroke}
          strokeLinecap={total ? "round" : "butt"}
          strokeDasharray={c}
          strokeDashoffset={off}
          style={{ transition: "stroke-dashoffset 1s cubic-bezier(0.16,1,0.3,1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="font-display font-bold text-[1.8rem] leading-none text-night-900 tnum">
            {total === 0 ? "—" : `${Math.round(pPct)}%`}
          </p>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-1">present</p>
        </div>
      </div>
    </div>
  );
}

/* ---------- Subject-wise horizontal bars with 75% marker ---------- */
export function SubjectBars({ items }: { items: SubjectSummary[] }) {
  const shown = items.filter((s) => s.total > 0);
  return (
    <div className="space-y-4">
      {shown.map((s, i) => {
        const p = s.percent ?? 0;
        const low = p < 75;
        return (
          <div key={s.subjectId} className="group rounded-xl p-2 -mx-2 hover:bg-slate-50/90 transition-colors">
            <div className="flex items-baseline justify-between gap-3 mb-2">
              <p className="text-[13px] font-bold text-slate-700 truncate flex items-center gap-1.5">
                <span className="font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-100">
                  {s.code}
                </span>
                <span className="truncate">{s.name}</span>
              </p>
              <p className="text-[13px] font-bold tnum shrink-0" style={{ color: toneForPctLabel(p) }}>
                {s.percent}%
                <span className="text-slate-400 font-semibold text-[11px] ml-1.5">
                  {s.attended}/{s.total}
                </span>
              </p>
            </div>
            <div className="relative h-2.5 rounded-full bg-slate-100 overflow-visible">
              <div
                className="h-full rounded-full anim-bar transition-all"
                style={{
                  width: `${Math.min(100, p)}%`,
                  background: toneForPctLabel(p),
                  animationDelay: `${i * 80}ms`,
                }}
              />
              <span
                className={cn(
                  "absolute -top-0.5 -bottom-0.5 w-0.5 rounded-full transition-colors",
                  low ? "bg-bad-500/60" : "bg-night-900/25",
                )}
                style={{ left: "75%" }}
                title="75% minimum threshold"
              />
            </div>
          </div>
        );
      })}
      {shown.length === 0 && <p className="text-[13px] text-slate-400 font-medium py-6 text-center">No attendance recorded yet.</p>}
    </div>
  );
}

/* ---------- Interactive Trend area chart ---------- */
export function TrendArea({ points, height = 195 }: { points: TrendPoint[]; height?: number }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const padX = 14;
  const padTop = 18;
  const padBottom = 28;

  if (points.length < 2) {
    return <p className="text-[13px] text-slate-400 font-medium py-10 text-center">Not enough sessions to draw a trend yet.</p>;
  }

  const innerH = H - padTop - padBottom;
  const x = (i: number) => padX + (i / (points.length - 1)) * (W - padX * 2);
  const y = (p: number) => padTop + innerH - (p / 100) * innerH;

  const line = points.map((pt, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(pt.percent).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)},${(H - padBottom).toFixed(1)} L${x(0).toFixed(1)},${(H - padBottom).toFixed(1)} Z`;

  const ticks = [0, 25, 50, 75, 100];
  const labelIndices = points.length <= 4
    ? points.map((_, i) => i)
    : [0, Math.floor((points.length - 1) / 2), points.length - 1];

  const activePt = hoverIdx !== null ? points[hoverIdx] : null;
  const activeX = hoverIdx !== null ? x(hoverIdx) : 0;
  const activeY = hoverIdx !== null && activePt ? y(activePt.percent) : 0;

  return (
    <div className="relative select-none" onMouseLeave={() => setHoverIdx(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible" role="img" aria-label="Attendance trend">
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-brand-500)" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--color-brand-500)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* subtle danger band below 75% */}
        <rect
          x={padX}
          y={y(75)}
          width={W - padX * 2}
          height={y(0) - y(75)}
          fill="var(--color-bad-500)"
          fillOpacity="0.03"
          rx="4"
        />

        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={padX}
              x2={W - padX}
              y1={y(t)}
              y2={y(t)}
              stroke={t === 75 ? "var(--color-bad-300)" : "#e7ebf4"}
              strokeWidth={t === 75 ? 1.4 : 1}
              strokeDasharray={t === 75 ? "5 4" : undefined}
            />
            <text
              x={W - padX}
              y={y(t) - 4}
              textAnchor="end"
              fontSize="10"
              fontWeight={700}
              fill={t === 75 ? "var(--color-bad-500)" : "#94a3b8"}
            >
              {t === 75 ? "75% min" : `${t}%`}
            </text>
          </g>
        ))}

        <path d={area} fill="url(#trendFill)" />
        <path
          d={line}
          fill="none"
          stroke="var(--color-brand-600)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {hoverIdx !== null && activePt && (
          <line
            x1={activeX}
            x2={activeX}
            y1={padTop}
            y2={H - padBottom}
            stroke="var(--color-brand-300)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
        )}

        {points.map((pt, i) => {
          const isHovered = hoverIdx === i;
          const isBelow = pt.percent < 75;
          return (
            <g key={pt.date}>
              {isHovered && (
                <circle
                  cx={x(i)}
                  cy={y(pt.percent)}
                  r="9"
                  fill={isBelow ? "var(--color-bad-500)" : "var(--color-brand-500)"}
                  fillOpacity="0.16"
                />
              )}
              <circle
                cx={x(i)}
                cy={y(pt.percent)}
                r={isHovered ? "5" : "3.5"}
                fill="white"
                stroke={isBelow ? "var(--color-bad-500)" : "var(--color-brand-600)"}
                strokeWidth="2.3"
                className="transition-all duration-150"
              />
              {/* larger invisible hit target */}
              <rect
                x={x(i) - Math.max(12, (W - padX * 2) / points.length / 2)}
                y={padTop}
                width={Math.max(24, (W - padX * 2) / points.length)}
                height={innerH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onClick={() => setHoverIdx(i)}
              />
            </g>
          );
        })}

        {labelIndices.map((idx, pos) => (
          <text
            key={points[idx].date}
            x={x(idx)}
            y={H - 8}
            textAnchor={pos === 0 ? "start" : pos === labelIndices.length - 1 ? "end" : "middle"}
            fontSize="10.5"
            fontWeight={600}
            fill="#64748b"
          >
            {fmtDay(points[idx].date)}
          </text>
        ))}
      </svg>

      {hoverIdx !== null && activePt && (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-xl bg-night-900 text-white px-3 py-1.5 shadow-lg border border-white/10 whitespace-nowrap anim-fade-in"
          style={{
            left: `${(activeX / W) * 100}%`,
            top: `${Math.max(14, (activeY / H) * 100 - 4)}%`,
          }}
        >
          <p className="text-[10.5px] font-semibold text-slate-300">{fmtDay(activePt.date)}</p>
          <p className="text-[13px] font-bold tnum flex items-center gap-1.5">
            <span className={cn("w-1.5 h-1.5 rounded-full", activePt.percent >= 75 ? "bg-ok-400" : "bg-bad-400")} />
            {activePt.percent}%
          </p>
        </div>
      )}
    </div>
  );
}
