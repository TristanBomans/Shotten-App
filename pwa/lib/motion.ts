/** True when the user asked the OS for less motion. Safe during SSR. */
export function prefersReducedMotion(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Exit for full-screen pages (back button, system back gesture): the page
 * first shrinks a little with rounded corners, then slides off to the right,
 * matching the interactive swipe-back in lib/swipeBack.ts.
 */
export const pageExit = {
    x: '100%',
    scale: 0.9,
    borderRadius: 28,
    transition: {
        x: { type: 'spring', stiffness: 360, damping: 38, delay: 0.04 },
        scale: { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] },
        borderRadius: { duration: 0.18 },
    },
} as const;
