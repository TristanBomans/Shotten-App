'use client';

import { useState, useCallback, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { fetchAllScraperTeams, type ScraperTeam } from '@/lib/useData';
import { Loader2 } from 'lucide-react';
import { hapticPatterns } from '@/lib/haptic';
import { EmptyState } from './ui/controls';
import { useLanguage } from '@/lib/i18n';

interface LeagueViewProps {
    selectedLeague: string;
    onSelectedLeagueChange: (league: string) => void;
    onLeagueDataChange?: (data: { leagues: string[]; teams: ScraperTeam[] }) => void;
    onSelectTeam?: (id: number) => void;
    /** True while the league tab is showing; the standings load on its first visit. */
    active: boolean;
}

function isOwnTeam(name: string) {
    return name.toLowerCase().includes('wille ma ni');
}

function gdColor(gd: number) {
    if (gd > 0) return 'var(--ok)';
    if (gd < 0) return 'var(--no)';
    return 'var(--text-3)';
}

const TABULAR: CSSProperties = { fontVariantNumeric: 'tabular-nums' };

function TeamMeta({ team }: { team: ScraperTeam }) {
    const { t } = useLanguage();
    const played = team.matchesPlayed ?? 0;
    if (played === 0) return null;

    const w = team.wins ?? 0;
    const d = team.draws ?? 0;
    const l = team.losses ?? 0;
    const gf = team.goalsFor ?? 0;
    const ga = team.goalsAgainst ?? 0;

    return (
        <div
            style={{
                marginTop: 2,
                fontSize: 'var(--fs-3xs)',
                color: 'var(--text-3)',
                display: 'flex',
                alignItems: 'baseline',
                gap: 5,
                whiteSpace: 'nowrap',
                ...TABULAR,
            }}
        >
            <span>{t('lg.played', { n: played })}</span>
            <span style={{ opacity: 0.5 }} aria-hidden>·</span>
            <span>
                <span style={{ fontWeight: 500, color: 'var(--text-2)' }}>{w}</span>
                <span style={{ fontWeight: 500, color: 'var(--ok)' }}>{t('lg.w')}</span>
                {'\u00A0'}
                <span style={{ fontWeight: 500, color: 'var(--text-2)' }}>{d}</span>
                <span style={{ fontWeight: 500 }}>{t('lg.d')}</span>
                {'\u00A0'}
                <span style={{ fontWeight: 500, color: 'var(--text-2)' }}>{l}</span>
                <span style={{ fontWeight: 500, color: 'var(--no)' }}>{t('lg.l')}</span>
            </span>
            <span style={{ opacity: 0.5 }} aria-hidden>·</span>
            <span>
                {gf}<span style={{ opacity: 0.6 }}>–</span>{ga}
            </span>
        </div>
    );
}

export default function LeagueView({
    selectedLeague,
    onSelectedLeagueChange,
    onLeagueDataChange,
    onSelectTeam,
    active,
}: LeagueViewProps) {
    const [teams, setTeams] = useState<ScraperTeam[]>([]);
    const [status, setStatus] = useState<'loading' | 'failed' | 'ready'>('loading');
    const requestedRef = useRef(false);
    const { t } = useLanguage();

    const allLeagues = useMemo(() => {
        const unique = Array.from(new Set(teams.map(team => team.leagueName).filter(Boolean))) as string[];
        return unique.sort();
    }, [teams]);

    const leagues = useMemo(() => {
        const ourTeams = teams.filter(team => isOwnTeam(team.name));
        const ourLeagues = Array.from(new Set(ourTeams.map(team => team.leagueName).filter(Boolean))) as string[];
        return ourLeagues.length > 0 ? ourLeagues.sort() : allLeagues;
    }, [allLeagues, teams]);

    useEffect(() => {
        if (leagues.length === 0) return;
        if (!selectedLeague || !leagues.includes(selectedLeague)) {
            onSelectedLeagueChange(leagues[0]);
        }
    }, [leagues, selectedLeague, onSelectedLeagueChange]);

    useEffect(() => {
        if (teams.length > 0) onLeagueDataChange?.({ leagues, teams });
    }, [leagues, teams, onLeagueDataChange]);

    const loadTeams = useCallback(() => {
        if (requestedRef.current) return;
        requestedRef.current = true;
        fetchAllScraperTeams()
            .then((data) => {
                setTeams(data);
                setStatus('ready');
            })
            .catch((err) => {
                console.error('Failed to load league data:', err);
                requestedRef.current = false; // reopening the tab tries again
                setStatus('failed');
            });
    }, []);

    // The standings are close to 1 MB: load them when the tab first opens.
    useEffect(() => {
        if (active) loadTeams();
    }, [active, loadTeams]);

    const filteredTeams = useMemo(() => {
        if (!selectedLeague) return [];
        return teams
            .filter(team => team.leagueName === selectedLeague)
            .sort((a, b) => (a.rank || 99) - (b.rank || 99));
    }, [teams, selectedLeague]);

    const handleTeamClick = (team: ScraperTeam) => {
        hapticPatterns.tap();
        onSelectTeam?.(team.externalId);
    };

    if (status === 'failed') {
        return (
            <div className="screen">
                <EmptyState
                    title={t('lg.failed')}
                    description={t('net.lostDesc')}
                    action={
                        <button
                            className="btn btn-primary press"
                            onClick={() => {
                                setStatus('loading');
                                loadTeams();
                            }}
                        >
                            {t('net.retry')}
                        </button>
                    }
                />
            </div>
        );
    }

    if (status === 'loading') {
        return (
            <div className="screen flex-center" style={{ minHeight: '60dvh' }}>
                <Loader2 className="animate-spin" size={22} color="var(--text-2)" />
            </div>
        );
    }

    const gridTemplate = '24px minmax(0, 1fr) 40px 40px';

    return (
        <>
            <div className="screen">
                <div className="section-label">
                    <span>{t('lg.standings')}{selectedLeague ? ` — ${selectedLeague}` : ''}</span>
                    <span className="t-num">{filteredTeams.length}</span>
                </div>
                <div className="list-section">
                    {/* Table header */}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: gridTemplate,
                            gap: 10,
                            padding: '10px 14px 9px',
                            fontSize: '0.6rem',
                            fontWeight: 600,
                            color: 'var(--text-3)',
                        }}
                        aria-hidden
                    >
                        <div>#</div>
                        <div>{t('lg.team')}</div>
                        <div style={{ textAlign: 'right' }}>{t('lg.gd')}</div>
                        <div style={{ textAlign: 'right' }}>{t('lg.pts')}</div>
                    </div>

                    {filteredTeams.length > 0 ? filteredTeams.map((team, index) => {
                        const rank = team.rank ?? index + 1;
                        const highlighted = isOwnTeam(team.name);
                        const gd = team.goalDifference ?? 0;

                        return (
                            <button
                                key={team.externalId}
                                type="button"
                                className="row"
                                onClick={() => handleTeamClick(team)}
                                aria-label={t('lg.rowAria', { name: team.name, rank, points: team.points ?? 0 })}
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: gridTemplate,
                                    gap: 10,
                                    padding: '9px 14px',
                                    minHeight: 48,
                                    alignItems: 'center',
                                    background: highlighted ? 'var(--bg-subtle)' : undefined,
                                }}
                            >
                                <span
                                    className="t-num"
                                    style={{
                                        fontWeight: 500,
                                        fontSize: 'var(--fs-2xs)',
                                        color: rank === 1 ? 'var(--text-1)' : 'var(--text-3)',
                                    }}
                                >
                                    {rank}
                                </span>

                                <span style={{ minWidth: 0 }}>
                                    <span
                                        style={{
                                            display: 'block',
                                            fontWeight: highlighted ? 600 : 500,
                                            fontSize: 'var(--fs-xs)',
                                            lineHeight: 1.3,
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {team.name}
                                    </span>
                                    <TeamMeta team={team} />
                                </span>

                                <span
                                    className="t-num"
                                    style={{
                                        textAlign: 'right',
                                        fontWeight: 500,
                                        fontSize: 'var(--fs-2xs)',
                                        color: gdColor(gd),
                                    }}
                                >
                                    {gd > 0 ? `+${gd}` : gd}
                                </span>

                                <span
                                    className="t-num"
                                    style={{
                                        textAlign: 'right',
                                        fontWeight: 600,
                                        fontSize: 'var(--fs-sm)',
                                        letterSpacing: '-0.01em',
                                    }}
                                >
                                    {team.points ?? 0}
                                </span>
                            </button>
                        );
                    }) : (
                        <EmptyState title={t('lg.none')} description={t('lg.noneDesc')} compact />
                    )}
                </div>
            </div>
        </>
    );
}
