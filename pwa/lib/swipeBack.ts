'use client';

import { useEffect } from 'react';
import { hapticPatterns } from './haptic';
import { prefersReducedMotion } from './motion';

/**
 * X-style swipe back: drag a full-screen page (.flow-page) to the right from
 * anywhere on it and it follows the finger, while the screen below slides in
 * from a slight offset and its dim lifts. Let go past the threshold (or with
 * a flick) and the page leaves through its own back button, so history and
 * the nav stack stay exactly as with a tap on Back.
 *
 * Runs on native touch events and inline styles: no React renders while
 * dragging. Horizontal scrollers inside the page (tab pagers, carousels) keep
 * the gesture as long as they can still scroll left.
 */

const START_SLOP = 8; // px before the gesture picks a direction
const UNDER_OFFSET = 0.28; // the screen below starts this far left (fraction of width)
const DIM = 0.38; // dim over the screen below at the start
const COMMIT_RATIO = 0.35;
const COMMIT_VELOCITY = 0.45; // px/ms
const SETTLE_MS = 260;
const MIN_SCALE = 0.9; // the page shrinks to this as the swipe starts (X style)
const CORNER = 28; // px corner radius the page picks up while it shrinks
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

function zOf(el: HTMLElement): number {
    const z = parseInt(getComputedStyle(el).zIndex, 10);
    return Number.isNaN(z) ? 0 : z;
}

/** Open full-screen pages, lowest first. */
function stackedPages(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>('.flow-page'))
        .filter((el) => !el.dataset.swipeLeaving)
        .sort((a, b) => zOf(a) - zOf(b));
}

/** Can anything between the touch target and the page still scroll left? */
function blockedByScroller(target: Element, page: HTMLElement): boolean {
    for (let el: Element | null = target; el && el !== page; el = el.parentElement) {
        if (!(el instanceof HTMLElement)) continue;
        if (el.closest('[data-no-swipe-back], input[type="range"]')) return true;
        if (el.scrollWidth > el.clientWidth + 1 && el.scrollLeft > 1) {
            const overflow = getComputedStyle(el).overflowX;
            if (overflow === 'auto' || overflow === 'scroll') return true;
        }
    }
    return false;
}

function findBackButton(page: HTMLElement): HTMLElement | null {
    return page.querySelector<HTMLElement>('.flow-header button[aria-label="Back"]');
}

export function useSwipeBack(enabled: boolean) {
    useEffect(() => {
        if (!enabled || typeof window === 'undefined') return;

        let gesture: null | {
            id: number;
            startX: number;
            startY: number;
            decided: boolean;
            page: HTMLElement;
            back: HTMLElement;
            under: HTMLElement[];
            dim: HTMLDivElement | null;
            width: number;
            dx: number;
            lastX: number;
            lastT: number;
            velocity: number;
            pastThreshold: boolean;
        } = null;
        let busy = false;

        const paint = (g: NonNullable<typeof gesture>, dx: number) => {
            const p = Math.min(1, Math.max(0, dx / g.width));
            // Shrink and round off quickly at the start, then mostly slide.
            const lift = Math.min(1, p * 3);
            const scale = 1 - (1 - MIN_SCALE) * lift;
            g.page.style.transform = `translate3d(${dx}px, 0, 0) scale(${scale})`;
            g.page.style.borderRadius = `${CORNER * Math.min(1, p * 5)}px`;
            const underX = -UNDER_OFFSET * g.width * (1 - p);
            g.under.forEach((el) => {
                el.style.transform = `translate3d(${underX}px, 0, 0)`;
            });
            if (g.dim) g.dim.style.opacity = String(DIM * (1 - p));
        };

        const setTransition = (g: NonNullable<typeof gesture>, on: boolean) => {
            const value = on ? `transform ${SETTLE_MS}ms ${EASE}` : 'none';
            g.page.style.transition = on ? `${value}, border-radius ${SETTLE_MS}ms ${EASE}` : 'none';
            g.under.forEach((el) => {
                el.style.transition = value;
            });
            if (g.dim) g.dim.style.transition = on ? `opacity ${SETTLE_MS}ms ${EASE}` : 'none';
        };

        const cleanup = (g: NonNullable<typeof gesture>, keepPageHidden: boolean) => {
            g.page.style.removeProperty('will-change');
            if (!keepPageHidden) {
                g.page.style.removeProperty('transform');
                g.page.style.removeProperty('transition');
                g.page.style.removeProperty('box-shadow');
                g.page.style.removeProperty('border-radius');
                g.page.style.removeProperty('transform-origin');
            }
            g.under.forEach((el) => {
                el.style.removeProperty('transform');
                el.style.removeProperty('transition');
                el.style.removeProperty('will-change');
            });
            g.dim?.remove();
            document.documentElement.removeAttribute('data-swipe-back');
        };

        const begin = (g: NonNullable<typeof gesture>) => {
            g.decided = true;
            const pages = stackedPages();
            const below = pages[pages.indexOf(g.page) - 1];
            g.under = below
                ? [below]
                : Array.from(document.querySelectorAll<HTMLElement>('.app-frame, .screen-header'));
            g.under.forEach((el) => {
                el.style.willChange = 'transform';
            });
            const dim = document.createElement('div');
            dim.setAttribute('aria-hidden', 'true');
            dim.style.cssText = `position:fixed;inset:0;background:#000;pointer-events:none;opacity:${DIM};z-index:${zOf(g.page) - 1}`;
            document.body.appendChild(dim);
            g.dim = dim;
            g.page.style.boxShadow = '-12px 0 32px rgb(0 0 0 / 0.35)';
            g.page.style.transformOrigin = '50% 50%';
            g.page.style.willChange = 'transform';
            document.documentElement.setAttribute('data-swipe-back', '');
            setTransition(g, false);
        };

        const onStart = (event: TouchEvent) => {
            if (busy || gesture || event.touches.length !== 1) return;
            if (window.matchMedia('(min-width: 1024px)').matches) return;
            const target = event.target as Element | null;
            const pages = stackedPages();
            const page = pages[pages.length - 1];
            if (!target || !page || !page.contains(target)) return;
            // Still sliding in (framer-motion owns transform until it settles).
            const inline = page.style.transform;
            if (inline && inline !== 'none' && !/^translateX\(0(px|%)?\)$/.test(inline)) return;
            const back = findBackButton(page);
            if (!back) return;
            const touch = event.touches[0];
            gesture = {
                id: touch.identifier,
                startX: touch.clientX,
                startY: touch.clientY,
                decided: false,
                page,
                back,
                under: [],
                dim: null,
                width: page.getBoundingClientRect().width || window.innerWidth,
                dx: 0,
                lastX: touch.clientX,
                lastT: event.timeStamp,
                velocity: 0,
                pastThreshold: false,
            };
        };

        const onMove = (event: TouchEvent) => {
            const g = gesture;
            if (!g) return;
            const touch = Array.from(event.changedTouches).find((t) => t.identifier === g.id);
            if (!touch) return;
            const dx = touch.clientX - g.startX;
            const dy = touch.clientY - g.startY;

            if (!g.decided) {
                if (Math.abs(dx) < START_SLOP && Math.abs(dy) < START_SLOP) return;
                const horizontalRight = dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.2;
                if (!horizontalRight || !event.cancelable || blockedByScroller(event.target as Element, g.page)) {
                    gesture = null;
                    return;
                }
                begin(g);
                g.startX = touch.clientX; // no jump: follow from here
            }

            event.preventDefault();
            const x = Math.max(0, touch.clientX - g.startX);
            const dt = event.timeStamp - g.lastT;
            if (dt > 0) g.velocity = 0.8 * ((touch.clientX - g.lastX) / dt) + 0.2 * g.velocity;
            g.lastX = touch.clientX;
            g.lastT = event.timeStamp;
            g.dx = x;
            const past = x > g.width * COMMIT_RATIO;
            if (past !== g.pastThreshold) {
                g.pastThreshold = past;
                if (past) hapticPatterns.tap();
            }
            paint(g, x);
        };

        const onEnd = (event: TouchEvent) => {
            const g = gesture;
            if (!g || !Array.from(event.changedTouches).some((t) => t.identifier === g.id)) return;
            gesture = null;
            if (!g.decided) return;

            const commit =
                event.type !== 'touchcancel' &&
                (g.dx > g.width * COMMIT_RATIO || (g.velocity > COMMIT_VELOCITY && g.dx > 24));
            const instant = prefersReducedMotion();
            busy = true;
            setTransition(g, !instant);
            // Paint the end state on the next frame so the transition picks it up.
            requestAnimationFrame(() => {
                paint(g, commit ? g.width : 0);
                window.setTimeout(() => {
                    if (commit) {
                        // Hide the page where the gesture left it; its own exit
                        // animation would otherwise start again from x = 0.
                        g.page.dataset.swipeLeaving = '1';
                        g.page.style.visibility = 'hidden';
                        g.page.style.pointerEvents = 'none';
                        g.back.click();
                        // Normally the page unmounts after its exit. If it is
                        // still here (close was refused), give it back.
                        window.setTimeout(() => {
                            if (!g.page.isConnected) return;
                            delete g.page.dataset.swipeLeaving;
                            ['visibility', 'pointer-events', 'transform', 'transition', 'box-shadow', 'will-change', 'border-radius', 'transform-origin']
                                .forEach((prop) => g.page.style.removeProperty(prop));
                        }, 2000);
                    }
                    cleanup(g, commit);
                    busy = false;
                }, instant ? 0 : SETTLE_MS);
            });
        };

        document.addEventListener('touchstart', onStart, { passive: true, capture: true });
        document.addEventListener('touchmove', onMove, { passive: false, capture: true });
        document.addEventListener('touchend', onEnd, { capture: true });
        document.addEventListener('touchcancel', onEnd, { capture: true });
        return () => {
            document.removeEventListener('touchstart', onStart, { capture: true });
            document.removeEventListener('touchmove', onMove, { capture: true });
            document.removeEventListener('touchend', onEnd, { capture: true });
            document.removeEventListener('touchcancel', onEnd, { capture: true });
            if (gesture?.decided) cleanup(gesture, false);
            gesture = null;
        };
    }, [enabled]);
}
