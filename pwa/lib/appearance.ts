export const PORTFOLIO_FONT_STORAGE_KEY = 'portfolioFont';
export const TEXT_SIZE_STORAGE_KEY = 'textSize';
export const TEXT_SIZE_MIN = -3;
export const TEXT_SIZE_MAX = 5;
// Shotten's current body size is 14px on every breakpoint. Keeping that
// base makes step 0 exactly the existing UI while retaining Portfolio's
// stepped root-scale interaction.
export const TEXT_SIZE_BASE_PX = 14;

export interface AppearancePreferences {
    portfolioFont: boolean;
    textSizeStep: number;
}

export const DEFAULT_APPEARANCE_PREFERENCES: AppearancePreferences = {
    portfolioFont: false,
    textSizeStep: 0,
};

export function clampTextSizeStep(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, Math.round(value)));
}

export function getTextSizeScale(step: number): number {
    return (TEXT_SIZE_BASE_PX + clampTextSizeStep(step)) / TEXT_SIZE_BASE_PX;
}

export function readAppearancePreferences(): AppearancePreferences {
    if (typeof window === 'undefined') return DEFAULT_APPEARANCE_PREFERENCES;
    try {
        const storedStep = Number(window.localStorage.getItem(TEXT_SIZE_STORAGE_KEY)) || 0;
        return {
            portfolioFont: window.localStorage.getItem(PORTFOLIO_FONT_STORAGE_KEY) === 'true',
            textSizeStep: clampTextSizeStep(storedStep),
        };
    } catch {
        return DEFAULT_APPEARANCE_PREFERENCES;
    }
}

export function applyAppearancePreferences(preferences: AppearancePreferences): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (preferences.portfolioFont) {
        root.setAttribute('data-font', 'portfolio');
    } else {
        root.removeAttribute('data-font');
    }

    const step = clampTextSizeStep(preferences.textSizeStep);
    if (step === 0) {
        root.style.removeProperty('--text-scale');
    } else {
        root.style.setProperty('--text-scale', String(getTextSizeScale(step)));
    }
}
