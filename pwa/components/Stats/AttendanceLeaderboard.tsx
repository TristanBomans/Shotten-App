'use client';

import type { MatchResult, PlayerWithStats } from '../StatsView';
import { useLanguage } from '@/lib/i18n';
import { LeaderboardCell, LeaderboardHead, LeaderboardRow, LeaderboardValue, sharedPlace } from './LeaderboardTable';

const FORM_WIDTH = 56;

interface AttendanceLeaderboardProps {
    playerStats: PlayerWithStats[];
    currentPlayerId: number;
    onSelectPlayer?: (id: number) => void;
}

const formDotColor: Record<MatchResult['status'], string> = {
    present: 'var(--ok)',
    maybe: 'var(--warn)',
    notPresent: 'var(--no)',
    ghost: 'var(--tbd)',
};

/** Primary stats view: players ranked by attendance %. */
export default function AttendanceLeaderboard({ playerStats, currentPlayerId, onSelectPlayer }: AttendanceLeaderboardProps) {
    const { t } = useLanguage();
    const pcts = playerStats.map(p => p.stats.attendancePct);
    return (
        <>
            <div className="section-label">
                <span>{t('st.attendance')}</span>
                <span className="t-num">{playerStats.length}</span>
            </div>
            <div className="list-section">
                <LeaderboardHead name={t('st.colPlayer')}>
                    <LeaderboardCell width={FORM_WIDTH} align="left">{t('st.colForm')}</LeaderboardCell>
                    <LeaderboardCell>%</LeaderboardCell>
                </LeaderboardHead>
                {playerStats.map((player, i) => {
                    const place = sharedPlace(pcts, i);
                    return (
                        <LeaderboardRow
                            key={player.id}
                            place={place}
                            showPlace={place === i + 1}
                            name={player.name}
                            isMe={player.id === currentPlayerId}
                            label={t('st.rowAria', { name: player.name, rank: place, pct: pcts[i] })}
                            onSelect={() => onSelectPlayer?.(player.id)}
                        >
                            <span style={{ display: 'flex', gap: 4, width: FORM_WIDTH, flexShrink: 0 }}>
                                {player.stats.recentForm.map((status, j) => (
                                    <span
                                        key={j}
                                        style={{ width: 6, height: 6, borderRadius: '50%', background: formDotColor[status] }}
                                    />
                                ))}
                            </span>
                            <LeaderboardValue value={pcts[i]} suffix="%" />
                        </LeaderboardRow>
                    );
                })}
            </div>
        </>
    );
}
