import type { Translate } from './i18n';

/** "33d", "3d 8h", "5h 20m", "12m". Hours stop mattering from a week out. */
export function formatDuration(t: Translate, diffMs: number): string {
    const mins = Math.max(0, Math.floor(diffMs / 60_000));
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    const [d, h, m] = [t('time.d'), t('time.h'), t('time.m')];
    if (days >= 7) return `${days}${d}`;
    if (days > 0) return `${days}${d} ${hours % 24}${h}`;
    if (hours > 0) return `${hours}${h} ${mins % 60}${m}`;
    return `${mins}${m}`;
}

export function formatCountdown(t: Translate, diffMs: number): string {
    return diffMs <= 0 ? t('time.now') : t('time.in', { time: formatDuration(t, diffMs) });
}
