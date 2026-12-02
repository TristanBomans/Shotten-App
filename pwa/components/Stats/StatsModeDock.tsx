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

const EMERGE_MS = 520;
const RETRACT_MS = 200;
const SPRING = 'cubic-bezier(0.34, 1.32, 0.64, 1)';

/**
 * Attendance/Goals switch, docked just above the tab bar in thumb reach.
 * It grows out of the active Leaderboard tab pill when the stats page
 * becomes current and tucks back into it when you leave. On desktop (no tab
 * bar) it pops up from below instead.
 */
export default function StatsModeDock({ mode, onModeChange, active }: StatsModeDockProps) {
    const rootRef = useRef<HTMLDivElement>(null);
    // Kept rendered while it retracts, so the exit can play.
    const [present, setPresent] = useState(active);
    if (active && !present) setPresent(true);

    useLayoutEffect(() => {
        const root = rootRef.current;
        const pill = root?.querySelector<HTMLElement>('.seg');
        if (!root || !pill || !present) return;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const items = pill.querySelectorAll<HTMLElement>('.seg-item, .seg-thumb');

        const fromTab = (): Keyframe => {
            const tab = document.querySelector<HTMLElement>('.tabbar-item[data-tab="stats"]');
            const a = pill.getBoundingClientRect();
            const b = tab?.getBoundingClientRect();
            if (reduce) return { opacity: 0 };
            if (!b || b.width === 0 || a.width === 0) {
                return { opacity: 0, transform: 'translateY(16px) scale(0.9)', filter: 'blur(6px)' };
            }
            const dx = b.left + b.width / 2 - (a.left + a.width / 2);
            const dy = b.top + b.height / 2 - (a.top + a.height / 2);
            return {
                opacity: 0,
                transform: `translate(${dx}px, ${dy}px) scale(${b.width / a.width}, ${b.height / a.height})`,
                filter: 'blur(4px)',
            };
        };

        if (active) {
            pill.animate([fromTab(), { opacity: 1, offset: 0.35 }, { opacity: 1, transform: 'none', filter: 'none' }], {
                duration: reduce ? 160 : EMERGE_MS,
                easing: reduce ? 'ease-out' : SPRING,
                fill: 'backwards',
            });
            items.forEach((el) =>
                el.animate([{ opacity: 0 }, { opacity: 1 }], {
                    duration: 220,
                    delay: reduce ? 0 : 140,
                    easing: 'ease-out',
                    fill: 'backwards',
                }),
            );
            return;
        }

        const exit = pill.animate([{ opacity: 1, transform: 'none', filter: 'none' }, fromTab()], {
            duration: RETRACT_MS,
            easing: 'cubic-bezier(0.32, 0, 0.67, 0)',
            fill: 'forwards',
        });
        exit.onfinish = () => {
            exit.cancel();
            setPresent(false);
        };
        return () => {
            exit.onfinish = null;
            exit.cancel();
        };
    }, [active, present]);

    if (!present || typeof document === 'undefined') return null;

    return createPortal(
        <div ref={rootRef} className="stats-mode-dock">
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
