/**
 * Motion preference helpers.
 * `prefersReducedMotion` now lives in lib/motionSettings so the in-app
 * "Reduce motion" toggle is honoured everywhere the OS setting is.
 */
export { prefersReducedMotion, getReduceMotion } from './motionSettings';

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
