'use client';

import { useId } from 'react';
import type { AttendanceHistoryPoint } from '../StatsView';
import { formatDateSafe, parseDate } from '@/lib/dateUtils';

const HEIGHT = 72;
/** Room for the line and the end dot at 100% and 0%. */
const INSET = 5;

/** Smooth line that eases between matches and never overshoots their values. */
function curvePath(points: { x: number; y: number }[]) {
    return points.reduce((path, { x, y }, i) => {
        if (i === 0) return `M${x} ${y}`;
        const prev = points[i - 1];
        const mid = (prev.x + x) / 2;
        return `${path}C${mid} ${prev.y} ${mid} ${y} ${x} ${y}`;
    }, '');
}

/** The first match of each month, leaving out labels that would overlap. */
function monthLabels(history: AttendanceHistoryPoint[]) {
    const labels: { x: number; text: string; alignEnd: boolean }[] = [];
    let previousMonth = -1;
    history.forEach((point, i) => {
        const date = parseDate(point.date);
        if (!date || date.getMonth() === previousMonth) return;
        previousMonth = date.getMonth();
        const x = (i / (history.length - 1)) * 100;
        const alignEnd = x > 90;
        const last = labels[labels.length - 1];
        if (last && x - last.x < (alignEnd ? 20 : 11)) return;
        labels.push({ x, text: formatDateSafe(date, { month: 'short' }, ''), alignEnd });
    });
    return labels;
}

/** How the attendance rate moved over the season, oldest match first. */
export default function AttendanceCurve({ history }: { history: AttendanceHistoryPoint[] }) {
    const gradientId = `curve${useId().replace(/\W/g, '')}`;
    if (history.length < 2) return null;

    const points = history.map(({ attendancePct }, i) => ({
        x: (i / (history.length - 1)) * 100,
        y: INSET + (1 - attendancePct / 100) * (HEIGHT - 2 * INSET),
    }));
    const line = curvePath(points);

    return (
        // The right margin keeps the end dot inside the panel's padding.
        <div aria-hidden style={{ marginRight: 4 }}>
            <div style={{ position: 'relative', height: HEIGHT }}>
                {/* Stretched to the panel width; the stroke keeps its thickness. */}
                <svg
                    viewBox={`0 0 100 ${HEIGHT}`}
                    preserveAspectRatio="none"
                    style={{ display: 'block', width: '100%', height: '100%', overflow: 'visible' }}
                >
                    <defs>
                        <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={HEIGHT}>
                            <stop offset="0" stopColor="var(--ok)" stopOpacity={0.28} />
                            <stop offset="1" stopColor="var(--ok)" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <path d={`${line}L100 ${HEIGHT}L0 ${HEIGHT}Z`} fill={`url(#${gradientId})`} />
                    <path
                        d={line}
                        fill="none"
                        stroke="var(--ok)"
                        strokeWidth={2}
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                    />
                </svg>
                <span
                    style={{
                        position: 'absolute',
                        left: '100%',
                        top: points[points.length - 1].y,
                        width: 10,
                        height: 10,
                        margin: '-5px 0 0 -5px',
                        borderRadius: '50%',
                        background: 'var(--ok)',
                        border: '2px solid var(--bg-panel)',
                    }}
                />
            </div>
            <div style={{ position: 'relative', height: 14, marginTop: 6, fontSize: 'var(--fs-3xs)', lineHeight: '14px', color: 'var(--text-3)' }}>
                {monthLabels(history).map(({ x, text, alignEnd }) => (
                    <span
                        key={x}
                        style={{ position: 'absolute', left: `${x}%`, transform: alignEnd ? 'translateX(-100%)' : undefined }}
                    >
                        {text}
                    </span>
                ))}
            </div>
        </div>
    );
}
