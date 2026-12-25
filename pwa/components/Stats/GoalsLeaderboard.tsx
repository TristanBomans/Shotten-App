'use client';

import { useLanguage } from '@/lib/i18n';
import { rankScorers, type GoalsIndex } from '@/lib/goals';
import type { PlayerWithStats } from '../StatsView';
import { LeaderboardCell, LeaderboardHead, LeaderboardRow, LeaderboardValue, sharedPlace } from './LeaderboardTable';

interface GoalsLeaderboardProps {
    players: PlayerWithStats[];
    goals: GoalsIndex;
    currentPlayerId: number;
    onSelectPlayer?: (id: number) => void;
}

const mutedCell = { fontSize: 'var(--fs-xs)', color: 'var(--text-2)' };

/** Second stats view: goals leaderboard from LZV data. */
export default function GoalsLeaderboard({ players, goals, currentPlayerId, onSelectPlayer }: GoalsLeaderboardProps) {
    const { t } = useLanguage();
    const ranked = rankScorers(players, goals);
    const unlinked = players.filter(p => p.stats.totalMatches > 0 && !goals.byPlayer.get(p.id)?.link).length;
    const goalCounts = ranked.map(r => r.goals.goals);
    const teamGoals = goalCounts.reduce((sum, count) => sum + count, 0);

    if (ranked.length === 0) {
        return (
            <div className="panel" style={{ padding: '24px 18px', textAlign: 'center' }}>
                <h2 className="t-title" style={{ marginBottom: 6 }}>{t('st.goalsEmpty')}</h2>
                <p className="t-body" style={{ maxWidth: 320, margin: '0 auto' }}>
                    {t('st.goalsEmptyBody')}
                </p>
            </div>
        );
    }

    return (
        <>
            <div className="section-label">
                <span>{t('st.goals')}</span>
                <span className="t-num">{t('st.goalCount', { count: teamGoals })}</span>
            </div>
            <div className="list-section">
                <LeaderboardHead name={t('st.colPlayer')}>
                    <LeaderboardCell>{t('st.colMatches')}</LeaderboardCell>
                    {goals.hasAssists && <LeaderboardCell>{t('st.colAssists')}</LeaderboardCell>}
                    <LeaderboardCell>{t('st.goals')}</LeaderboardCell>
                </LeaderboardHead>
                {ranked.map(({ player, goals: g }, i) => {
                    const place = sharedPlace(goalCounts, i);
                    const label = [
                        player.name,
                        t('st.goalCount', { count: g.goals }),
                        ...(goals.hasAssists ? [t('st.assistCount', { count: g.assists })] : []),
                        t('c.matches', { count: g.gamesPlayed }),
                    ].join(', ');
                    return (
                        <LeaderboardRow
                            key={player.id}
                            place={place}
                            showPlace={place === i + 1}
                            name={player.name}
                            isMe={player.id === currentPlayerId}
                            label={label}
                            onSelect={() => onSelectPlayer?.(player.id)}
                        >
                            <LeaderboardCell style={mutedCell}>{g.gamesPlayed}</LeaderboardCell>
                            {goals.hasAssists && <LeaderboardCell style={mutedCell}>{g.assists}</LeaderboardCell>}
                            <LeaderboardValue value={g.goals} />
                        </LeaderboardRow>
                    );
                })}
            </div>
            {unlinked > 0 && (
                <p className="t-caption" style={{ padding: '6px 4px 0' }}>
                    {t('st.unlinked', { count: unlinked })}
                </p>
            )}
        </>
    );
}
