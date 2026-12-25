'use client';

import type { CSSProperties, ReactNode } from 'react';
import { hapticPatterns } from '@/lib/haptic';

const PLACE_WIDTH = 18;
const GAP = 8;

/** 1-based place where equal values share the best one: 1, 1, 1, 4. Expects a sorted list. */
export function sharedPlace(values: number[], index: number): number {
    return values.indexOf(values[index]) + 1;
}

const nameStyle: CSSProperties = {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
};

/** Fixed-width column, so numbers and their heading line up in every row. */
export function LeaderboardCell({ width = 46, align = 'right', style, children }: {
    width?: number;
    align?: 'left' | 'right';
    style?: CSSProperties;
    children: ReactNode;
}) {
    return (
        <span className="t-num" style={{ width, textAlign: align, whiteSpace: 'nowrap', flexShrink: 0, ...style }}>
            {children}
        </span>
    );
}

/** The ranking value itself: bold, or quiet when it is zero. */
export function LeaderboardValue({ value, suffix = '' }: { value: number; suffix?: string }) {
    return (
        <LeaderboardCell style={value === 0 ? { color: 'var(--text-3)' } : { fontWeight: 600 }}>
            {value}{suffix}
        </LeaderboardCell>
    );
}

/** Column headings; hidden from screen readers because every row has a full label. */
export function LeaderboardHead({ name, children }: { name: string; children: ReactNode }) {
    return (
        <div
            aria-hidden
            className="row row-static"
            style={{ gap: GAP, minHeight: 30, paddingTop: 0, paddingBottom: 0, fontSize: 'var(--fs-3xs)', color: 'var(--text-3)' }}
        >
            <span style={{ width: PLACE_WIDTH, flexShrink: 0 }} />
            <span style={nameStyle}>{name}</span>
            {children}
        </div>
    );
}

interface LeaderboardRowProps {
    place: number;
    /** False for players sharing the place of the row above. */
    showPlace: boolean;
    name: string;
    isMe: boolean;
    label: string;
    onSelect: () => void;
    children: ReactNode;
}

/** One player on one line. */
export function LeaderboardRow({ place, showPlace, name, isMe, label, onSelect, children }: LeaderboardRowProps) {
    return (
        <button
            className="row"
            onClick={() => {
                hapticPatterns.tap();
                onSelect();
            }}
            aria-label={label}
            style={{ gap: GAP, minHeight: 40, paddingTop: 0, paddingBottom: 0, background: isMe ? 'var(--bg-subtle)' : undefined }}
        >
            <span className="t-num" style={{ width: PLACE_WIDTH, flexShrink: 0, fontSize: 'var(--fs-2xs)', color: 'var(--text-3)' }}>
                {showPlace && place}
            </span>
            <span style={{ ...nameStyle, fontWeight: isMe ? 600 : 500 }}>{name}</span>
            {children}
        </button>
    );
}
