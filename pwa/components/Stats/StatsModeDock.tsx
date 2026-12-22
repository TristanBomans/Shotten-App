'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { hapticPatterns } from '@/lib/haptic';
import { SegmentedControl } from '../ui/controls';
import type { StatsMode } from './StatsModeHeader';
import { useLanguage } from '@/lib/i18n';

interface StatsModeDockProps {
    mode: StatsMode;
    onModeChange: (mode: StatsMode) => void;
    /** True while the stats page is the current tab. */
    active: boolean;
}

const EMERGE_MS = 460;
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
 * leaving pours it back down into the tab. A small tail under the switch
 * points at the tab, so it reads as coming from it. On desktop (no tab bar)
 * it simply
 * pops up from below.
 */
export default function StatsModeDock({ mode, onModeChange, active }: StatsModeDockProps) {
    const rootRef = useRef<HTMLDivElement>(null);
    const blobRef = useRef<HTMLDivElement>(null);
    // Kept rendered while it retracts, so the exit can play.
    const [present, setPresent] = useState(active);
    if (active && !present) setPresent(true);

    // Aim the tail at the Leaderboard tab (hidden when there is no tab bar).
    useEffect(() => {
        const root = rootRef.current;
        if (!root || !present) return;
        const place = () => {
            const tab = document.querySelector<HTMLElement>('.tabbar-item[data-tab="stats"]')?.getBoundingClientRect();
            if (!tab || tab.width === 0) {
                root.style.removeProperty('--tail-x');
                return;
            }
            root.style.setProperty('--tail-x', `${tab.left + tab.width / 2 - root.getBoundingClientRect().left}px`);
        };
        place();
        window.addEventListener('resize', place);
        return () => window.removeEventListener('resize', place);
    }, [present]);

    useLayoutEffect(() => {
        const root = rootRef.current;
        const blob = blobRef.current;
        const seg = root?.querySelector<HTMLElement>('.seg');
        const tail = root?.querySelector<HTMLElement>('.stats-dock-tail');
        if (!root || !blob || !seg || !tail || !present) return;
        const pill = seg;

        pill.getAnimations().forEach(a => a.cancel());
        tail.getAnimations().forEach(a => a.cancel());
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
            // The tail fades along with the switch.
            if (el === pill) running.push(tail.animate(frames.map(({ opacity }) => ({ opacity })), opts));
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
                { ...toFrame(column, 0.32), opacity: 1 },
                { ...toFrame(pillBox, 0.7), opacity: 1 },
                { ...toFrame(pillBox, 1), opacity: 0 },
            ], { duration: EMERGE_MS, easing: EASE, fill: 'both' });
            // The real switch fades in while the blob widens, so it is never empty.
            play(pill, [{ opacity: 0 }, { opacity: 1 }], {
                duration: EMERGE_MS * 0.35,
                delay: EMERGE_MS * 0.45,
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

    const { t } = useLanguage();
    if (!present || typeof document === 'undefined') return null;

    return createPortal(
        <div ref={rootRef} className="stats-mode-dock">
            <div ref={blobRef} className="stats-dock-blob" aria-hidden />
            <svg className="stats-dock-tail" width="16" height="7" viewBox="0 0 16 7" aria-hidden>
                <path className="stats-dock-tail-fill" d="M0 0 H16 L9.4 6.1 Q8 7.3 6.6 6.1 Z" />
                <path className="stats-dock-tail-edge" d="M0 0.5 L6.6 6.1 Q8 7.3 9.4 6.1 L16 0.5" />
            </svg>
            <SegmentedControl<StatsMode>
                aria-label={t('st.title')}
                appearance="glass"
                value={mode}
                onChange={next => {
                    hapticPatterns.toggle();
                    onModeChange(next);
                }}
                options={[
                    { value: 'attendance', label: t('st.attendance') },
                    { value: 'goals', label: t('st.goals') },
                ]}
            />
        </div>,
        document.body,
    );
}
