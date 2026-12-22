import type { Match, Player } from '@/lib/mockData';
import type { RosterPlayer } from './types';

/**
 * The match team's players, each with their response for this match.
 * `activeIds` (see getActivePlayerIds) marks silent players as inactive.
 */
export function buildRoster(match: Match, allPlayers: Player[], activeIds: Set<number> | null = null): RosterPlayer[] {
    return allPlayers
        .filter(p => p.teamIds?.includes(match.teamId))
        .map(player => {
            const att = match.attendances?.find(a => a.playerId === player.id);
            return {
                ...player,
                status: att?.status || 'Unknown',
                away: att?.status === 'NotPresent' && att.autoAbsenceId != null,
                inactive: !att && activeIds !== null && !activeIds.has(player.id),
            };
        });
}
