import { useMemo, useState } from 'react';
import { compactVND, niceMax } from './RevenueChart';

// Bảng màu data-viz (slot 1 xanh dương, slot 2 cam - đã kiểm tra mù màu trên nền sáng). Màu đi theo series, không theo thứ hạng.
const SERIES_COLORS = ['#257de0', '#f47230'];
const GRID = '#e7e6e1';
const BASELINE = '#b8b7b0';

const W = 720;
const H = 280;
const M = { top: 14, right: 12, bottom: 30, left: 56 };

function columnPath(x, y, w, h) {
  if (h <= 0) return '';
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h} Z`;
}

/**
 * Cột nhóm (tối đa 2 series) theo danh mục trên trục x, ví dụ 12 tháng.
 * labels: ['T1', ...]; series: [{ name, values: [số] }]; format: hàm định dạng số trong tooltip / bảng.
 * Có chú thích, tooltip khi rê chuột / focus bàn phím, và nút xem dạng bảng.
 */
export default function GroupedBarChart({ labels, series, format = (v) => v, compact = compactVND, title }) {
  const [hover, setHover] = useState(null);
  const [asTable, setAsTable] = useState(false);

  const g = useMemo(() => {
    const plotW = W - M.left - M.right;
    const plotH = H - M.top - M.bottom;
    const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values.map(Number))));
    const band = plotW / Math.max(labels.length, 1);
    const groupW = Math.min(band * 0.7, 44);
    const gap = 2; // khe 2px giữa hai cột cạnh nhau
    const barW = (groupW - gap * (series.length - 1)) / series.length;
    const y = (v) => M.top + plotH - (Number(v) / max) * plotH;
    return { plotW, plotH, max, band, groupW, gap, barW, y };
  }, [labels, series]);

  const ticks = [0, 1, 2, 3, 4].map((i) => (g.max / 4) * i);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-4 text-xs text-gray-600" aria-label={`Chú thích ${title ?? ''}`}>
          {series.map((s, i) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: SERIES_COLORS[i] }} /> {s.name}
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setAsTable((t) => !t)} className="text-xs font-medium text-blue-700 hover:underline">
          {asTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}
        </button>
      </div>

      {asTable ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-gray-500">
              <tr><th className="py-1 pr-3">Tháng</th>{series.map((s) => <th key={s.name} className="py-1 pr-3 text-right">{s.name}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {labels.map((label, i) => (
                <tr key={label}><td className="py-1 pr-3 text-gray-700">{label}</td>{series.map((s) => <td key={s.name} className="py-1 pr-3 text-right tabular-nums">{format(s.values[i])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative mt-2">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={M.left} x2={W - M.right} y1={g.y(t)} y2={g.y(t)} stroke={t === 0 ? BASELINE : GRID} strokeWidth="1" />
                <text x={M.left - 8} y={g.y(t)} dy="0.32em" textAnchor="end" className="fill-gray-500 text-[14px]">{compact(t)}</text>
              </g>
            ))}
            {labels.map((label, i) => {
              const x0 = M.left + g.band * i + (g.band - g.groupW) / 2;
              return (
                <g key={label}>
                  {/* vùng rê chuột rộng hơn cột */}
                  <rect x={M.left + g.band * i} y={M.top} width={g.band} height={g.plotH} fill={hover === i ? 'rgba(37,125,224,0.06)' : 'transparent'}
                    tabIndex={0} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                    aria-label={`${label}: ${series.map((s) => `${s.name} ${format(s.values[i])}`).join(', ')}`} />
                  {series.map((s, k) => {
                    const v = Number(s.values[i]);
                    const top = g.y(v);
                    return <path key={s.name} d={columnPath(x0 + k * (g.barW + g.gap), top, g.barW, M.top + g.plotH - top)} fill={SERIES_COLORS[k]} pointerEvents="none" />;
                  })}
                  <text x={M.left + g.band * i + g.band / 2} y={H - 10} textAnchor="middle" className="fill-gray-500 text-[14px]">{label}</text>
                </g>
              );
            })}
          </svg>
          {hover !== null && (
            <div className="pointer-events-none absolute top-0 rounded-lg bg-gray-900 px-3 py-2 text-xs text-white shadow-lg"
              style={{ left: `${((M.left + g.band * hover + g.band / 2) / W) * 100}%`, transform: 'translateX(-50%)' }}>
              <p className="font-semibold">{labels[hover]}</p>
              {series.map((s, k) => (
                <p key={s.name} className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: SERIES_COLORS[k] }} /> {s.name}: <span className="font-semibold">{format(s.values[hover])}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
