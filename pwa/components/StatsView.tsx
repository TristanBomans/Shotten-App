'use client';

import { useState, useEffect, useMemo } from 'react';
import { Trophy, Megaphone, Sparkles, Armchair, Beer, Ghost, Hourglass, CalendarDays, Clock3 } from 'lucide-react';
import type { Match, Player } from '@/lib/mockData';
import { formatMatchDate, formatTimeSafe, parseDate, parseDateToTimestamp } from '@/lib/dateUtils';
import PlayerDetailPage from './Pages/PlayerDetailPage';
import RulesPage from './Pages/RulesPage';
import MotmLeaderboard from './Motm/MotmLeaderboard';
import AttendanceLeaderboard from './Stats/AttendanceLeaderboard';
import GoalsLeaderboard from './Stats/GoalsLeaderboard';
import StatsModeHeader, { STATS_MODE_ORDER, type StatsMode } from './Stats/StatsModeHeader';
import StatsModeDock from './Stats/StatsModeDock';
import { NAV_RESELECT_EVENT, type NavReselectDetail } from './ui/AppNav';
import ModeSwap from './ui/ModeSwap';
import WrappedPage from './Wrapped/WrappedPage';
import { buildGoalsIndex } from '@/lib/goals';
import { useGoalsData } from '@/lib/useGoals';
import { buildPlayerWrapped, buildTeamWrapped, isSeasonOver, type WrappedTarget } from '@/lib/wrapped';
import { useMotmVotes } from '@/lib/motm';
import { getMotmVotingState, summarizeMotm } from '@/lib/motmRules';
import { useLanguage, type Translate } from '@/lib/i18n';

interface StatsViewProps {
    matches: Match[];
    players: Player[];
    currentPlayerId: number;
    showRules?: boolean;
    onShowRulesChange?: (open: boolean) => void;
    selectedPlayerId?: number | null;
    onSelectPlayer?: (id: number | null) => void;
    /** True while Stats is the current tab (drives the mode dock). */
    active?: boolean;
}

// Rank configuration — percentage based
export const RANKS = [
    { name: 'Club Legend', icon: Trophy, minPct: 90, color: 'var(--warn)', bg: 'rgb(var(--warn-rgb) / 0.13)' },
    { name: 'Ultra', icon: Megaphone, minPct: 75, color: 'var(--warn)', bg: 'rgb(var(--warn-rgb) / 0.13)' },
    { name: 'Plastic Fan', icon: Sparkles, minPct: 60, color: 'var(--accent)', bg: 'rgb(var(--accent-rgb) / 0.13)' },
    { name: 'Bench Warmer', icon: Armchair, minPct: 45, color: 'var(--text-3)', bg: 'var(--bg-subtle)' },
    { name: 'Casual', icon: Beer, minPct: 25, color: 'var(--warn)', bg: 'rgb(var(--warn-rgb) / 0.13)' },
    { name: 'Professional Ghost', icon: Ghost, minPct: 0, color: 'var(--tbd)', bg: 'rgb(var(--tbd-rgb) / 0.13)' },
];

function getRank(attendancePct: number) {
    return RANKS.find(r => attendancePct >= r.minPct) || RANKS[RANKS.length - 1];
}

export interface MatchResult {
    matchId: number;
    matchName: string;
    date: Date;
    status: 'present' | 'maybe' | 'notPresent' | 'ghost';
}

export interface AttendanceHistoryPoint {
    matchIndex: number;
    attendancePct: number;
    matchName: string;
    date: string;
}

export const INCLUDE_FORFAIT_STORAGE_KEY = 'statsIncludeForfait';
export const INCLUDE_FORFAIT_EVENT = 'statsIncludeForfaitChanged';

function calculatePlayerStats(player: Player, allMatches: Match[], includeForfait = false) {
    // Filter: player's team's matches, past, and at least 1 person Present.
    // Forfait matches are skipped by default; when opted in they count as long
    // as anyone responded (nobody may be "Present" when the team forfeited).
    const now = Date.now();
    const relevantMatches = allMatches.filter(m => {
        const isPast = parseDateToTimestamp(m.date) < now;
        const isPlayerTeam = player.teamIds.includes(m.teamId);
        if (!isPast || !isPlayerTeam) return false;
        if (m.forfait === true) {
            return includeForfait && (m.attendances?.length ?? 0) > 0;
        }
        return m.attendances?.some(a => a.status === 'Present') ?? false;
    });

    const sortedMatches = [...relevantMatches].sort((a, b) =>
        parseDateToTimestamp(b.date) - parseDateToTimestamp(a.date)
    );

    let presentCount = 0;
    let maybeCount = 0;
    let absentCount = 0;
    let ghostCount = 0;

    const matchResults: MatchResult[] = [];

    sortedMatches.forEach(match => {
        const attendance = match.attendances?.find(a => a.playerId === player.id);

        let status: MatchResult['status'];

        if (!attendance) {
            status = 'ghost';
            ghostCount++;
        } else if (attendance.status === 'Present') {
            status = 'present';
            presentCount++;
        } else if (attendance.status === 'Maybe') {
            status = 'maybe';
            maybeCount++;
        } else {
            status = 'notPresent';
            absentCount++;
        }

        matchResults.push({
            matchId: match.id,
            matchName: match.name,
            date: parseDate(match.date) || new Date(0),
            status,
        });
    });

    const recentForm = matchResults.slice(0, 5).map(r => r.status);

    // Streak calculation (matches newest-first in matchResults)
    let currentPresent = 0;
    let currentAbsent = 0;
    let bestPresent = 0;
    let tempPresent = 0;

    for (let i = 0; i < matchResults.length; i++) {
        const r = matchResults[i];
        if (r.status === 'present') {
            if (currentAbsent > 0) break;
            currentPresent++;
        } else if (r.status === 'notPresent' || r.status === 'ghost') {
            if (currentPresent > 0) break;
            currentAbsent++;
        } else {
            break;
        }
    }

    for (const r of matchResults) {
        if (r.status === 'present') {
            tempPresent++;
            bestPresent = Math.max(bestPresent, tempPresent);
        } else {
            tempPresent = 0;
        }
    }

    const attendancePct = relevantMatches.length > 0 ? Math.round((presentCount / relevantMatches.length) * 100) : 0;

    // Build chronological attendance history (oldest first)
    const chronologicalMatches = [...relevantMatches].sort((a, b) =>
        parseDateToTimestamp(a.date) - parseDateToTimestamp(b.date)
    );
    let runningPresent = 0;
    const attendanceHistory: AttendanceHistoryPoint[] = chronologicalMatches.map((match, index) => {
        const attendance = match.attendances?.find(a => a.playerId === player.id);
        if (attendance?.status === 'Present') {
            runningPresent++;
        }
        return {
            matchIndex: index + 1,
            attendancePct: Math.round((runningPresent / (index + 1)) * 100),
            matchName: match.name,
            date: match.date,
        };
    });

    return {
        presentCount,
        maybeCount,
        absentCount,
        ghostCount,
        totalMatches: relevantMatches.length,
        rank: getRank(attendancePct),
        recentForm,
        matchResults,
        currentStreakPresent: currentPresent,
        currentStreakAbsent: currentAbsent,
        bestStreak: bestPresent,
        attendancePct,
        attendanceHistory,
    };
}

export type PlayerWithStats = Player & { stats: ReturnType<typeof calculatePlayerStats> };

function formatCountdownLong(t: Translate, diffMs: number): string {
    const mins = Math.max(0, Math.floor(diffMs / 60_000));
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (days > 0) return t('c.days', { count: days });
    if (hours > 0) return t('c.hours', { count: hours });
    return t('c.minutes', { count: mins });
}

/** Leaderboard place; players with the same rate share it. */
function attendancePlace(ranked: PlayerWithStats[], pct: number): number {
    return ranked.findIndex(p => p.stats.attendancePct === pct) + 1;
}

export default function StatsView({
    matches,
    players,
    currentPlayerId,
    showRules,
    onShowRulesChange,
    selectedPlayerId,
    onSelectPlayer,
    active = true,
}: StatsViewProps) {
    const { t } = useLanguage();
    const [internalShowRules, setInternalShowRules] = useState(false);
    const isRulesOpen = showRules ?? internalShowRules;

    const [includeForfait, setIncludeForfait] = useState(() => {
        if (typeof window === 'undefined') return false;
        try {
            return localStorage.getItem(INCLUDE_FORFAIT_STORAGE_KEY) === 'true';
        } catch {
            return false;
        }
    });
    useEffect(() => {
        const onChange = (e: Event) => setIncludeForfait((e as CustomEvent<boolean>).detail === true);
        window.addEventListener(INCLUDE_FORFAIT_EVENT, onChange);
        return () => window.removeEventListener(INCLUDE_FORFAIT_EVENT, onChange);
    }, []);

    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 30_000);
        return () => clearInterval(interval);
    }, []);

    const setRulesOpen = (open: boolean) => {
        if (showRules === undefined) {
            setInternalShowRules(open);
        }
        onShowRulesChange?.(open);
    };

    const playerStats = useMemo(() => players.map(player => ({
        ...player,
        stats: calculatePlayerStats(player, matches, includeForfait),
    })).sort((a, b) => b.stats.attendancePct - a.stats.attendancePct), [players, matches, includeForfait]);


    const { data: goalsData } = useGoalsData();
    const goalsIndex = useMemo(
        () => buildGoalsIndex(players, matches, goalsData),
        [players, matches, goalsData]
    );
    const [statsMode, setStatsMode] = useState<StatsMode>('attendance');
    // Tapping the Stats tab again while on Stats flips Attendance/Goals.
    const hasGoals = goalsIndex.hasData;
    useEffect(() => {
        if (!hasGoals) return;
        const onReselect = (event: Event) => {
            if ((event as CustomEvent<NavReselectDetail>).detail?.view !== 'stats') return;
            setStatsMode(mode => (mode === 'goals' ? 'attendance' : 'goals'));
        };
        window.addEventListener(NAV_RESELECT_EVENT, onReselect);
        return () => window.removeEventListener(NAV_RESELECT_EVENT, onReselect);
    }, [hasGoals]);
    const [wrappedTarget, setWrappedTarget] = useState<WrappedTarget | null>(null);
    const openWrapped = (target: WrappedTarget) => setWrappedTarget(target);
    const seasonOver = useMemo(() => isSeasonOver(matches, now), [matches, now]);
    // Man of the match awards for the Wrapped card, fetched only while it's open.
    const motmMatches = useMemo(() => matches.filter(m => getMotmVotingState(m, now) !== 'none'), [matches, now]);
    const { votes: motmVotes } = useMotmVotes(motmMatches.map(m => m.id), wrappedTarget != null && motmMatches.length > 0);
    const motmAwards = useMemo(() => {
        const awards = new Map<number, number>();
        for (const [id, entry] of summarizeMotm(motmVotes, motmMatches, now)) awards.set(id, entry.awards);
        return awards;
    }, [motmVotes, motmMatches, now]);
    const wrappedModel = useMemo(() => {
        if (!wrappedTarget) return null;
        if (wrappedTarget.kind === 'team') return buildTeamWrapped(t, playerStats, matches, goalsIndex, motmAwards, now);
        const index = playerStats.findIndex(p => p.id === wrappedTarget.playerId);
        if (index < 0) return null;
        return buildPlayerWrapped(t, playerStats[index], attendancePlace(playerStats, playerStats[index].stats.attendancePct), playerStats.length, matches, goalsIndex, motmAwards, now);
    }, [t, wrappedTarget, playerStats, matches, goalsIndex, motmAwards, now]);

    const hasLeaderboardData = useMemo(
        () => playerStats.some(p => p.stats.totalMatches > 0),
        [playerStats]
    );

    const nextMatch = useMemo(() => {
        const upcoming = matches
            .map(m => ({ match: m, ts: parseDateToTimestamp(m.date) }))
            .filter(({ ts }) => ts > now)
            .sort((a, b) => a.ts - b.ts);
        return upcoming[0]?.match ?? null;
    }, [matches, now]);

    const nextMatchDate = useMemo(
        () => (nextMatch ? parseDate(nextMatch.date) : null),
        [nextMatch]
    );

    const selectedPlayer = selectedPlayerId != null
        ? playerStats.find(p => p.id === selectedPlayerId) || null
        : null;

    if (!hasLeaderboardData) {
        const diffMs = nextMatchDate ? nextMatchDate.getTime() - now : null;
        const startsIn = diffMs != null ? t('st.startsIn', { time: formatCountdownLong(t, diffMs) }) : undefined;

        return (
            <div className="screen">
                <div className="section-label">
                    <span>{t('st.attendance')}</span>
                    <span className="t-num" style={{ opacity: 0.5 }}>{playerStats.length}</span>
                </div>

                <div
                    className="panel"
                    style={{
                        padding: '28px 18px 22px',
                        textAlign: 'center',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 0,
                    }}
                >
                    <span
                        className="flex-center"
                        style={{
                            width: 44,
                            height: 44,
                            borderRadius: 12,
                            background: 'var(--bg-subtle)',
                            border: '1px solid var(--border-subtle)',
                            color: 'var(--text-3)',
                            marginBottom: 14,
                        }}
                        aria-hidden
                    >
                        <Hourglass size={20} />
                    </span>

                    <h2 className="t-title" style={{ marginBottom: 6 }}>
                        {t('st.noData')}
                    </h2>

                    {nextMatch && diffMs != null && diffMs > 0 ? (
                        <>
                            <p className="t-body" style={{ maxWidth: 320, marginBottom: 16 }}>
                                {t('st.notStarted')}
                            </p>

                            <div
                                role="timer"
                                aria-label={startsIn}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    fontSize: 'var(--fs-2xs)',
                                    fontWeight: 500,
                                    color: 'var(--text-3)',
                                    letterSpacing: '0.01em',
                                    marginBottom: 14,
                                }}
                            >
                                <Clock3 size={12} style={{ opacity: 0.7 }} aria-hidden />
                                <span className="t-num">{startsIn}</span>
                            </div>

                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    marginTop: 2,
                                    padding: '8px 12px',
                                    borderRadius: 'var(--r-sm)',
                                    background: 'var(--bg-subtle)',
                                    border: '1px solid var(--border-subtle)',
                                    maxWidth: '100%',
                                }}
                            >
                                <span
                                    className="flex-center"
                                    style={{
                                        width: 28,
                                        height: 28,
                                        borderRadius: 8,
                                        background: 'var(--bg-panel-raised)',
                                        border: '1px solid var(--border-hairline)',
                                        color: 'var(--text-2)',
                                        flexShrink: 0,
                                    }}
                                    aria-hidden
                                >
                                    <CalendarDays size={14} />
                                </span>
                                <span style={{ textAlign: 'left', minWidth: 0 }}>
                                    <span
                                        style={{
                                            display: 'block',
                                            fontSize: 'var(--fs-xs)',
                                            fontWeight: 600,
                                            lineHeight: 1.2,
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {nextMatch.name.replace(/-/g, ' — ')}
                                    </span>
                                    <span
                                        className="t-num"
                                        style={{ display: 'block', fontSize: 'var(--fs-3xs)', color: 'var(--text-3)', fontWeight: 600 }}
                                    >
                                        {formatMatchDate(nextMatchDate)} · {formatTimeSafe(nextMatchDate)}
                                        {nextMatch.location ? ` · ${nextMatch.location}` : ''}
                                    </span>
                                </span>
                            </div>
                        </>
                    ) : (
                        <p className="t-body" style={{ maxWidth: 320 }}>
                            {t('st.noneplayed')}
                        </p>
                    )}
                </div>

                <RulesPage open={isRulesOpen} onClose={() => setRulesOpen(false)} />

                <PlayerDetailPage
                    open={Boolean(selectedPlayer)}
                    player={selectedPlayer || ({} as PlayerWithStats)}
                    rank={selectedPlayer ? attendancePlace(playerStats, selectedPlayer.stats.attendancePct) : 0}
                    onClose={() => onSelectPlayer?.(null)}
                />
            </div>
        );
    }

    return (
        <div className="screen stats-screen" data-has-dock={hasGoals || undefined}>
            <div className="stats-screen-body">
            <StatsModeHeader
                onOpenWrapped={seasonOver ? () => openWrapped({ kind: 'team' }) : undefined}
            />

            <ModeSwap<StatsMode>
                mode={statsMode === 'goals' && goalsIndex.hasData ? 'goals' : 'attendance'}
                order={STATS_MODE_ORDER}
                render={mode => mode === 'goals' ? (
                    <GoalsLeaderboard
                        players={playerStats}
                        goals={goalsIndex}
                        currentPlayerId={currentPlayerId}
                        onSelectPlayer={id => onSelectPlayer?.(id)}
                    />
                ) : (
                    <AttendanceLeaderboard
                        playerStats={playerStats}
                        currentPlayerId={currentPlayerId}
                        onSelectPlayer={id => onSelectPlayer?.(id)}
                    />
                )}
            />

            <MotmLeaderboard
                matches={matches}
                players={players}
                currentPlayerId={currentPlayerId}
                onSelectPlayer={(id) => onSelectPlayer?.(id)}
            />

            {/* Rules Page */}
            <RulesPage open={isRulesOpen} onClose={() => setRulesOpen(false)} />

            {/* Player Detail Page */}
            <PlayerDetailPage
                open={Boolean(selectedPlayer)}
                player={selectedPlayer || ({} as PlayerWithStats)}
                rank={selectedPlayer ? attendancePlace(playerStats, selectedPlayer.stats.attendancePct) : 0}
                onClose={() => onSelectPlayer?.(null)}
                goals={selectedPlayer ? goalsIndex.byPlayer.get(selectedPlayer.id) : undefined}
                showAssists={goalsIndex.hasAssists}
                onOpenWrapped={seasonOver && selectedPlayer ? () => openWrapped({ kind: 'player', playerId: selectedPlayer.id }) : undefined}
            />

            <WrappedPage open={wrappedModel != null} model={wrappedModel} onClose={() => setWrappedTarget(null)} />
            </div>

            {hasGoals && <StatsModeDock mode={statsMode} onModeChange={setStatsMode} active={active} />}
        </div>
    );
}
