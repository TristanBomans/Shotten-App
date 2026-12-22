import type { Match } from './mockData';
import { isMatchFinished } from './dateUtils';
import type { Translate } from './i18n';

/** Futsal is five a side: below this the match is a forfait. */
export const MIN_PLAYERS = 5;

/** With fewer finished matches than this, silence says nothing about a player yet. */
const MIN_FINISHED_FOR_INACTIVE = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface SquadStatus {
    /** Players still missing to be able to play (0 = enough). */
    missing: number;
    /** Players on top of the first five. */
    subs: number;
    /** Louder as kick-off gets closer; `tbd` is the quiet tone. */
    tone: 'ok' | 'warn' | 'no' | 'tbd';
}

export function getSquadStatus(presentCount: number, kickoff: Date, now: number): SquadStatus {
    const missing = Math.max(0, MIN_PLAYERS - presentCount);
    const subs = Math.max(0, presentCount - MIN_PLAYERS);
    if (missing === 0) return { missing, subs, tone: 'ok' };
    const daysLeft = (kickoff.getTime() - now) / DAY_MS;
    return { missing, subs, tone: daysLeft <= 3 ? 'no' : daysLeft <= 14 ? 'warn' : 'tbd' };
}

export function squadStatusLabel(t: Translate, { missing, subs }: SquadStatus): string {
    if (missing > 0) return t('enough.short', { count: missing });
    return subs > 0 ? t('enough.subs', { count: subs }) : t('enough.exact');
}

/**
 * Players who answered at least once this season. Null while the season is too
 * young to call anyone inactive. The current player always counts: they are
 * using the app right now.
 */
export function getActivePlayerIds(matches: Match[], currentPlayerId: number, now = Date.now()): Set<number> | null {
    if (matches.filter(m => isMatchFinished(m.date, now)).length < MIN_FINISHED_FOR_INACTIVE) return null;
    const ids = new Set<number>([currentPlayerId]);
    for (const match of matches) {
        for (const attendance of match.attendances ?? []) ids.add(attendance.playerId);
    }
    return ids;
}
