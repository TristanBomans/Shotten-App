'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { hapticPatterns } from '@/lib/haptic';
import { SegmentedControl } from '../ui/controls';
import type { StatsMode } from './StatsModeHeader';

interface StatsModeDockProps {
    mode: StatsMode;
    onModeChange: (mode: StatsMode) => void;
    /** True while the stats page is the current tab. */
    active: boolean;
}

const EMERGE_MS = 560;
const RETRACT_MS = 340;
const EASE = 'cubic-bezier(0.3, 0.7, 0.4, 1)';

type Box = { left: number; top: number; width: number; height: number };

const toFrame = (b: Box, offset?: number): Keyframe => ({
    left: `${b.left}px`,
    top: `${b.top}px`,
    width: `${b.width}px`,
    height: `${b.height}px`,
    ...(offset !== undefined ? { offset } : {}),
});

/**
 * Attendance/Goals switch, docked just above the tab bar in thumb reach.
 * When the stats page becomes current, a liquid blob rises from behind the
 * Leaderboard tab, stretches up into a column and widens into the switch;
 * leaving pours it back down into the tab. On desktop (no tab bar) it simply
 * pops up from below.
 */
export default function StatsModeDock({ mode, onModeChange, active }: StatsModeDockProps) {
    const rootRef = useRef<HTMLDivElement>(null);
    const blobRef = useRef<HTMLDivElement>(null);
    // Kept rendered while it retracts, so the exit can play.
    const [present, setPresent] = useState(active);
    if (active && !present) setPresent(true);

    useLayoutEffect(() => {
        const root = rootRef.current;
        const blob = blobRef.current;
        const pill = root?.querySelector<HTMLElement>('.seg');
        if (!root || !blob || !pill || !present) return;

        pill.getAnimations().forEach(a => a.cancel());
        blob.getAnimations().forEach(a => a.cancel());

        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const tab = document.querySelector<HTMLElement>('.tabbar-item[data-tab="stats"]');
        const t = tab?.getBoundingClientRect();
        const p = pill.getBoundingClientRect();
        const liquid = !reduce && t && t.width > 0 && p.width > 0;

        const running: Animation[] = [];
        const play = (el: HTMLElement, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
            const a = el.animate(frames, opts);
            running.push(a);
            return a;
        };

        if (!liquid) {
            const hidden: Keyframe = reduce
                ? { opacity: 0 }
                : { opacity: 0, transform: 'translateY(16px) scale(0.9)', filter: 'blur(6px)' };
            const shown: Keyframe = { opacity: 1, transform: 'none', filter: 'none' };
            if (active) {
                play(pill, [hidden, shown], { duration: reduce ? 160 : 420, easing: EASE, fill: 'backwards' });
            } else {
                play(pill, [shown, hidden], { duration: 180, easing: 'ease-in', fill: 'forwards' })
                    .onfinish = () => setPresent(false);
            }
            return () => running.forEach(a => a.cancel());
        }

        // Shape keyframes: the tab, a column rising from it to the dock, the pill.
        const tabBox: Box = { left: t.left, top: t.top, width: t.width, height: t.height };
        const colW = Math.min(t.width * 0.78, p.height);
        const column: Box = {
            left: t.left + t.width / 2 - colW / 2,
            top: p.top,
            width: colW,
            height: t.top + t.height / 2 - p.top,
        };
        const pillBox: Box = { left: p.left, top: p.top, width: p.width, height: p.height };

        if (active) {
            play(blob, [
                { ...toFrame(tabBox, 0), opacity: 1 },
                { ...toFrame(column, 0.4), opacity: 1 },
                { ...toFrame(pillBox, 0.85), opacity: 1 },
                { ...toFrame(pillBox, 1), opacity: 0 },
            ], { duration: EMERGE_MS, easing: EASE, fill: 'both' });
            // The real switch takes over once the blob has its shape.
            play(pill, [{ opacity: 0 }, { opacity: 1 }], {
                duration: 160,
                delay: EMERGE_MS * 0.72,
                easing: 'ease-out',
                fill: 'backwards',
            });
            return () => running.forEach(a => a.cancel());
        }

        play(pill, [{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: 'ease-in', fill: 'forwards' });
        play(blob, [
            { ...toFrame(pillBox, 0), opacity: 1 },
            { ...toFrame(column, 0.45), opacity: 1 },
            { ...toFrame(tabBox, 1), opacity: 1 },
        ], { duration: RETRACT_MS, easing: 'cubic-bezier(0.5, 0, 0.6, 1)', fill: 'forwards' })
            // No cancel here: the forwards fill keeps everything hidden until unmount.
            .onfinish = () => setPresent(false);
        return () => running.forEach(a => {
            a.onfinish = null;
            a.cancel();
        });
    }, [active, present]);

    if (!present || typeof document === 'undefined') return null;

    return createPortal(
        <div ref={rootRef} className="stats-mode-dock">
            <div ref={blobRef} className="stats-dock-blob" aria-hidden />
            <SegmentedControl<StatsMode>
                aria-label="Leaderboard"
                appearance="glass"
                value={mode}
                onChange={next => {
                    hapticPatterns.toggle();
                    onModeChange(next);
                }}
                options={[
                    { value: 'attendance', label: 'Attendance' },
                    { value: 'goals', label: 'Goals' },
                ]}
            />
        </div>,
        document.body,
    );
}
