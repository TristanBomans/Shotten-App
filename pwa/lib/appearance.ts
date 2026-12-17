export const DM_SANS_VARIABLE_STORAGE_KEY = 'dmSansVariable';
export const TEXT_SIZE_STORAGE_KEY = 'textSize';
export const TEXT_SIZE_MIN = -3;
export const TEXT_SIZE_MAX = 5;
// Shotten's current body size is 14px on every breakpoint. Keeping that
// base makes step 0 exactly the existing UI while retaining the
// stepped root-scale interaction.
export const TEXT_SIZE_BASE_PX = 14;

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

export function getTextSizeScale(step: number): number {
    return (TEXT_SIZE_BASE_PX + clampTextSizeStep(step)) / TEXT_SIZE_BASE_PX;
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
        root.style.setProperty('--text-scale', String(getTextSizeScale(step)));
    }
}
