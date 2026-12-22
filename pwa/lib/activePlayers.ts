import type { Match } from './mockData';
import { isMatchFinished } from './dateUtils';

/** With fewer finished matches than this, silence says nothing about a player yet. */
const MIN_FINISHED_FOR_INACTIVE = 3;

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
