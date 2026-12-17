export const DM_SANS_VARIABLE_STORAGE_KEY = 'dmSansVariable';
export const TEXT_SIZE_STORAGE_KEY = 'textSize';
export const TEXT_SIZE_MIN = -3;
export const TEXT_SIZE_MAX = 5;
// Body text size in px, which a text-size step moves by 1px. Shotten's own
// type is 14px on every screen. With DM Sans Variable on, phones get the
// denser 13px body (15px root) that goes with that typography.
export const TEXT_SIZE_BASE_PX = 14;
export const TEXT_SIZE_COMPACT_BASE_PX = 13;
export const COMPACT_SCREEN_QUERY = '(max-width: 860px)';

export interface AppearancePreferences {
    dmSansVariable: boolean;
    textSizeStep: number;
}

export const DEFAULT_APPEARANCE_PREFERENCES: AppearancePreferences = {
    dmSansVariable: false,
    textSizeStep: 0,
};

export function clampTextSizeStep(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, Math.round(value)));
}

export function getTextSizeBasePx(dmSansVariable: boolean): number {
    if (!dmSansVariable || typeof window === 'undefined') return TEXT_SIZE_BASE_PX;
    return window.matchMedia(COMPACT_SCREEN_QUERY).matches ? TEXT_SIZE_COMPACT_BASE_PX : TEXT_SIZE_BASE_PX;
}

export function getTextSizeScale(step: number, basePx: number = TEXT_SIZE_BASE_PX): number {
    return (basePx + clampTextSizeStep(step)) / basePx;
}

export function readAppearancePreferences(): AppearancePreferences {
    if (typeof window === 'undefined') return DEFAULT_APPEARANCE_PREFERENCES;
    try {
        const storedStep = Number(window.localStorage.getItem(TEXT_SIZE_STORAGE_KEY)) || 0;
        return {
            dmSansVariable: window.localStorage.getItem(DM_SANS_VARIABLE_STORAGE_KEY) === 'true',
            textSizeStep: clampTextSizeStep(storedStep),
        };
    } catch {
        return DEFAULT_APPEARANCE_PREFERENCES;
    }
}

export function applyAppearancePreferences(preferences: AppearancePreferences): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (preferences.dmSansVariable) {
        root.setAttribute('data-font', 'dm-sans-variable');
    } else {
        root.removeAttribute('data-font');
    }

    const step = clampTextSizeStep(preferences.textSizeStep);
    if (step === 0) {
        root.style.removeProperty('--text-scale');
    } else {
        const basePx = getTextSizeBasePx(preferences.dmSansVariable);
        root.style.setProperty('--text-scale', String(getTextSizeScale(step, basePx)));
    }
}
