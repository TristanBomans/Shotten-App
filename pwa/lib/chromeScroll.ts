'use client';

import { useEffect } from 'react';

/**
 * X-style scroll chrome: scrolling down through a tab's content tucks the
 * screen header away and shrinks the tab bar to a single glass button with
 * the active tab; any scroll up (or reaching the top) brings both back.
 *
 * The state is one attribute on <html> (data-chrome="compact") so CSS does
 * the animation and scrolling causes no React renders.
 */

const COLLAPSE_AFTER = 72; // px from the top before the chrome may collapse
const DOWN_DELTA = 10; // px of downward travel that collapses
const UP_DELTA = 6; // px of upward travel that expands

export function setChromeCompact(compact: boolean) {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (compact) root.setAttribute('data-chrome', 'compact');
    else root.removeAttribute('data-chrome');
}

export function isChromeCompact(): boolean {
    return typeof document !== 'undefined' && document.documentElement.dataset.chrome === 'compact';
}

/** Watch vertical scrolling inside `.app-frame` (the tab views). */
export function useChromeScroll(enabled: boolean, resetKey: unknown) {
    // Switching tabs always shows the full chrome again.
    useEffect(() => {
        setChromeCompact(false);
    }, [resetKey]);

    useEffect(() => {
        if (!enabled || typeof window === 'undefined') return;
        const lastTop = new WeakMap<Element, number>();
        const travel = new WeakMap<Element, number>();

        const onScroll = (event: Event) => {
            const el = event.target;
            if (!(el instanceof HTMLElement) || !el.closest('.app-frame')) return;
            if (document.documentElement.hasAttribute('data-swipe-back')) return;
            const top = el.scrollTop;
            const prev = lastTop.get(el);
            lastTop.set(el, top);
            // First event for this scroller, or a horizontal pager scroll.
            if (prev === undefined || prev === top) return;

            const delta = top - prev;
            const max = el.scrollHeight - el.clientHeight;
            // iOS rubber-banding past either end must not toggle anything.
            if (top < 0 || top > max) return;

            if (top <= COLLAPSE_AFTER) {
                travel.set(el, 0);
                setChromeCompact(false);
                return;
            }
            // Accumulate travel in one direction; a reversal starts over.
            const run = travel.get(el) ?? 0;
            const next = Math.sign(run) === Math.sign(delta) ? run + delta : delta;
            travel.set(el, next);
            if (next > DOWN_DELTA) setChromeCompact(true);
            else if (next < -UP_DELTA) setChromeCompact(false);
        };

        document.addEventListener('scroll', onScroll, { capture: true, passive: true });
        return () => {
            document.removeEventListener('scroll', onScroll, { capture: true });
            setChromeCompact(false);
        };
    }, [enabled]);
}
