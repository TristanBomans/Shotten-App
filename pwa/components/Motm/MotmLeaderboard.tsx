'use client';

import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { useMotmVotes } from '@/lib/motm';
import { getMotmVotingState, summarizeMotm } from '@/lib/motmRules';
import type { Match, Player } from '@/lib/mockData';
import { useLanguage } from '@/lib/i18n';
import { LeaderboardCell, LeaderboardHead, LeaderboardRow, LeaderboardValue, sharedPlace } from '../Stats/LeaderboardTable';

const VOTES_WIDTH = 50;

interface MotmLeaderboardProps {
    matches: Match[];
    players: Player[];
    currentPlayerId: number;
    onSelectPlayer?: (id: number) => void;
}

/** Season man of the match table: awards first, then votes received. */
export default function MotmLeaderboard({ matches, players, currentPlayerId, onSelectPlayer }: MotmLeaderboardProps) {
    const { t } = useLanguage();
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 60_000);
        return () => clearInterval(interval);
    }, []);
    const votable = matches.filter(m => getMotmVotingState(m, now) !== 'none');
    const openCount = votable.filter(m => getMotmVotingState(m, now) === 'open').length;
    const { votes, loading } = useMotmVotes(votable.map(m => m.id), votable.length > 0);

    const summary = summarizeMotm(votes, votable, now);
    const rows = players
        .map(p => ({ player: p, ...(summary.get(p.id) ?? { awards: 0, votes: 0 }) }))
        .filter(r => r.awards > 0 || r.votes > 0)
        .sort((a, b) => b.awards - a.awards || b.votes - a.votes || a.player.name.localeCompare(b.player.name));
    // Votes break ties between awards, so only a full tie shares a place.
    const scores = rows.map(r => r.awards * 10_000 + r.votes);
    const closedCount = votable.length - openCount;

    if (votable.length === 0) return null;

    return (
        <section style={{ marginTop: 'var(--sp-5)' }} aria-label={t('mm.title')}>
            <div className="section-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Award size={13} aria-hidden />
                    {t('mm.title')}
                </span>
                <span className="t-num">
                    {t('c.matches', { count: closedCount })}
                </span>
            </div>
            <div className="list-section">
                {rows.length === 0 ? (
                    <div className="row row-static">
                        <span className="t-caption">{loading ? t('mm.loading') : t('mm.none')}</span>
                    </div>
                ) : (
                    <>
                        <LeaderboardHead name={t('st.colPlayer')}>
                            <LeaderboardCell width={VOTES_WIDTH}>{t('mm.votes')}</LeaderboardCell>
                            <LeaderboardCell>{t('mm.awards')}</LeaderboardCell>
                        </LeaderboardHead>
                        {rows.map((row, i) => {
                            const place = sharedPlace(scores, i);
                            return (
                                <LeaderboardRow
                                    key={row.player.id}
                                    place={place}
                                    showPlace={place === i + 1}
                                    name={row.player.name}
                                    isMe={row.player.id === currentPlayerId}
                                    label={`${t('mm.rowAria', { name: row.player.name, awards: row.awards })}, ${t('c.votes', { count: row.votes })}`}
                                    onSelect={() => onSelectPlayer?.(row.player.id)}
                                >
                                    <LeaderboardCell width={VOTES_WIDTH} style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-2)' }}>
                                        {row.votes}
                                    </LeaderboardCell>
                                    <LeaderboardValue value={row.awards} />
                                </LeaderboardRow>
                            );
                        })}
                    </>
                )}
            </div>
            {openCount > 0 && (
                <p className="t-caption" style={{ padding: '6px 4px 0' }}>
                    {t('mm.open', { count: openCount })}
                </p>
            )}
        </section>
    );
}
