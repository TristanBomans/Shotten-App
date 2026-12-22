const STORAGE_KEY = 'knownLeagues';

/** Leagues our team plays in, remembered so Settings doesn't need the full standings. */
export function readKnownLeagues(): string[] {
    if (typeof window === 'undefined') return [];
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
        return Array.isArray(stored) ? stored.filter((league): league is string => typeof league === 'string') : [];
    } catch {
        return [];
    }
}

export function saveKnownLeagues(leagues: string[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(leagues));
}
