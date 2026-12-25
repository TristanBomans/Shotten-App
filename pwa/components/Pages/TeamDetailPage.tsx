'use client';

import { useState, useEffect, useRef, useCallback, useMemo, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { pageExit } from '@/lib/motion';
import { ChevronLeft, ChevronRight, UserCircle, Trophy, Calendar, X, MoreHorizontal, ExternalLink, Home, Navigation, Palette } from 'lucide-react';
import { parseDateToTimestamp, formatDateSafe, formatTimeSafe } from '@/lib/dateUtils';
import { isHomeTeamForMatch } from '@/lib/teamNameMatching';
import type { ScraperTeam, ScraperPlayer } from '@/lib/useData';
import { fetchScraperPlayers } from '@/lib/useData';
import { API_BASE_URL } from '@/lib/config';
import { hapticPatterns } from '@/lib/haptic';
import { useLanguage } from '@/lib/i18n';
import { ListSection, Row, MetricRow } from '../ui/ListSection';
import { EmptyState, SegmentedControl } from '../ui/controls';
import GlassMenu from '../ui/GlassMenu';
import { outcomeLabels, outcomeLetters } from '../MatchBoard/MatchResult';
import { pageZIndex, useBackClose, useNavLevel } from '@/lib/navHistory';

const teamDetailTabs = ['overview', 'matches', 'squad'] as const;
type TeamDetailTab = typeof teamDetailTabs[number];

interface ScraperMatch {
    _id: string;
    externalId: string;
    date: string;
    homeTeam: string;
    awayTeam: string;
    homeScore: number;
    awayScore: number;
    location?: string;
    teamId: number;
    status: 'Scheduled' | 'Played' | 'Postponed';
    forfait?: boolean;
    resultId?: number | null;
}

interface TeamDetailPageProps {
    team: ScraperTeam;
    open: boolean;
    onClose: () => void;
    /** Opens an LZV match result on top of this page. */
    onSelectMatch: (resultId: number) => void;
}

interface CoreMatchLike {
    date: string;
    forfait?: boolean;
}

export default function TeamDetailPage({
    team,
    open,
    onClose,
    onSelectMatch,
}: TeamDetailPageProps) {
    const { t } = useLanguage();
    const level = useNavLevel();
    const zBase = pageZIndex(level);
    const [showImage, setShowImage] = useState(false);
    const [activeTab, setActiveTab] = useState<TeamDetailTab>('overview');
    const [matches, setMatches] = useState<ScraperMatch[]>([]);
    const [players, setPlayers] = useState<ScraperPlayer[]>([]);
    const [loadingMatches, setLoadingMatches] = useState(false);
    const [loadingPlayers, setLoadingPlayers] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    useBackClose(open && menuOpen, () => setMenuOpen(false));
    useBackClose(open && showImage && !!team?.imageBase64, () => setShowImage(false));


    const scrollRef = useRef<HTMLDivElement>(null);
    const lastTabRef = useRef<TeamDetailTab>('overview');
    // Set while a tab tap drives a smooth scroll, so the in-between scroll
    // positions aren't mistaken for a swipe back to the previous tab.
    const programmaticScrollRef = useRef<number | null>(null);

    // Fetch matches for this team (LZV + CoreMatches merged)
    useEffect(() => {
        if (!open || !team.externalId) return;
        const fetchMatches = async () => {
            setLoadingMatches(true);
            try {
                const [lzvRes, coreRes] = await Promise.all([
                    fetch(`${API_BASE_URL}/api/lzv/matches?teamId=${team.externalId}`),
                    fetch(`${API_BASE_URL}/api/Matches?teamName=${encodeURIComponent(team.name)}`)
                ]);

                let lzvMatches: ScraperMatch[] = [];
                let coreMatches: CoreMatchLike[] = [];

                if (lzvRes.ok) {
                    lzvMatches = await lzvRes.json();
                }

                if (coreRes.ok) {
                    coreMatches = await coreRes.json();
                }

                // Fix LZV dates: stored as UTC but represent Belgian local time
                // Strip timezone to treat them as local dates
                const fixLzvDate = (dateStr: string): string => {
                    return dateStr.replace(/[+-]\d{2}:\d{2}$/, '').replace('Z', '');
                };

                // Merge CoreMatch forfait data into LZV matches (match on calendar day)
                const mergedMatches = lzvMatches.map((lzvMatch: ScraperMatch) => {
                    const fixedDate = fixLzvDate(lzvMatch.date);
                    const lzvDate = new Date(fixedDate);

                    const coreMatch = coreMatches.find((core) => {
                        const coreDate = new Date(core.date);
                        return (
                            lzvDate.getFullYear() === coreDate.getFullYear() &&
                            lzvDate.getMonth() === coreDate.getMonth() &&
                            lzvDate.getDate() === coreDate.getDate()
                        );
                    });

                    if (coreMatch) {
                        return {
                            ...lzvMatch,
                            date: fixedDate,
                            forfait: coreMatch.forfait,
                        };
                    }

                    return {
                        ...lzvMatch,
                        date: fixedDate,
                    };
                });

                setMatches(mergedMatches);
            } catch (error) {
                console.warn('Failed to fetch team matches:', error);
            } finally {
                setLoadingMatches(false);
            }
        };
        fetchMatches();
    }, [open, team.externalId, team.name]);

    // Fetch players for this team
    useEffect(() => {
        if (!open || !team.externalId) return;
        const loadPlayers = async () => {
            setLoadingPlayers(true);
            try {
                const data = await fetchScraperPlayers(team.externalId);
                setPlayers(data);
            } catch (error) {
                console.warn('Failed to fetch team players:', error);
            } finally {
                setLoadingPlayers(false);
            }
        };
        loadPlayers();
    }, [open, team.externalId]);

    const getTabFromScroll = useCallback((): TeamDetailTab => {
        if (!scrollRef.current) return 'overview';

        const scrollLeft = scrollRef.current.scrollLeft;
        const viewWidth = scrollRef.current.clientWidth || 1;
        const tabIndex = Math.round(scrollLeft / viewWidth);

        return teamDetailTabs[tabIndex] || 'overview';
    }, []);

    const handleScroll = useCallback(() => {
        const target = programmaticScrollRef.current;
        if (target !== null && scrollRef.current) {
            if (Math.abs(scrollRef.current.scrollLeft - target) <= 1) {
                programmaticScrollRef.current = null;
            }
            return;
        }

        const nextTab = getTabFromScroll();
        if (nextTab !== lastTabRef.current) {
            hapticPatterns.swipe();
            lastTabRef.current = nextTab;
            setActiveTab(nextTab);
        }
    }, [getTabFromScroll]);

    const scrollToView = (view: TeamDetailTab) => {
        if (scrollRef.current) {
            const viewIndex = teamDetailTabs.indexOf(view);
            const left = viewIndex * scrollRef.current.clientWidth;
            if (Math.abs(scrollRef.current.scrollLeft - left) > 1) {
                programmaticScrollRef.current = left;
                // Fallback in case the scroll never lands exactly on target.
                window.setTimeout(() => {
                    if (programmaticScrollRef.current === left) programmaticScrollRef.current = null;
                }, 1000);
            }
            scrollRef.current.scrollTo({ left, behavior: 'smooth' });
        }
    };

    // Reset tab state when modal opens so indicator and content stay aligned
    // (state adjusted during render, refs/DOM in the effect below)
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) {
            setActiveTab('overview');
            setMenuOpen(false);
        }
    }

    useEffect(() => {
        if (open) {
            lastTabRef.current = 'overview';
            programmaticScrollRef.current = null;
            if (scrollRef.current) {
                scrollRef.current.scrollLeft = 0;
            }
        }
    }, [open]);

    const hasTeam = !!team?.externalId;

    // Calculate recent form from matches - memoized to prevent unnecessary re-renders
    const teamName = team?.name;
    const recentForm = useMemo(() => {
        if (!hasTeam || !teamName || matches.length === 0) return [];
        const playedMatches = matches
            .filter(m => m.status === 'Played')
            .sort((a, b) => parseDateToTimestamp(b.date) - parseDateToTimestamp(a.date))
            .slice(0, 5);

        return playedMatches.map(m => {
            const isHome = isHomeTeamForMatch(teamName, m.homeTeam, m.awayTeam);
            const teamScore = isHome ? m.homeScore : m.awayScore;
            const opponentScore = isHome ? m.awayScore : m.homeScore;

            if (teamScore > opponentScore) return 'W';
            if (teamScore < opponentScore) return 'L';
            return 'D';
        });
    }, [hasTeam, teamName, matches]);

    if (typeof document === 'undefined') return null;

    const winRate = team.matchesPlayed && team.matchesPlayed > 0
        ? Math.round(((team.wins || 0) / team.matchesPlayed) * 100)
        : 0;

    // Sort players by goals, using per-team stats for THIS team when available
    const sortedPlayers = hasTeam
        ? players
            .map(p => {
                const teamStats = p.teamStats?.find(ts => ts.teamId === team.externalId);
                return {
                    ...p,
                    goals: teamStats?.goals ?? p.goals,
                    assists: teamStats?.assists ?? p.assists,
                    gamesPlayed: teamStats?.gamesPlayed ?? p.gamesPlayed,
                    number: teamStats?.number ?? p.number,
                };
            })
            .sort((a, b) => b.goals - a.goals)
        : [];

    const paneStyle: CSSProperties = {
        minWidth: '100%',
        scrollSnapAlign: 'center',
        scrollSnapStop: 'always',
        overflowY: 'auto',
    };

    return createPortal(
        <AnimatePresence>
            {open && (
                <motion.div
                    className="flow-page"
                    style={{ zIndex: zBase }}
                    role="dialog"
                    aria-modal="true"
                    aria-label={team?.name || t('lg.team')}
                    initial={{ x: '100%' }}
                    animate={{ x: 0 }}
                    exit={pageExit}
                    transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                >
                    {/* Header */}
                    <div className="flow-header">
                        <div className="flow-header-inner">
                            <button
                                className="icon-action press"
                                onClick={() => {
                                    hapticPatterns.tap();
                                    onClose();
                                }}
                                aria-label={t('c.back')}
                            >
                                <ChevronLeft size={18} />
                            </button>
                            <div style={{ minWidth: 0, flex: 1 }}>
                                <h2
                                    style={{
                                        fontSize: 'var(--fs-sm)',
                                        fontWeight: 600,
                                        letterSpacing: '-0.01em',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                    }}
                                >
                                    {team?.name || ''}
                                </h2>
                                {team?.leagueName && (
                                    <p
                                        className="t-caption"
                                        style={{
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            marginTop: -1,
                                        }}
                                    >
                                        {team.leagueName}
                                    </p>
                                )}
                            </div>
                            <button
                                className="icon-action press"
                                onClick={() => {
                                    hapticPatterns.tap();
                                    setMenuOpen(o => !o);
                                }}
                                aria-label={t('c.more')}
                                aria-expanded={menuOpen}
                                style={menuOpen ? { background: 'var(--bg-subtle-strong)', color: 'var(--text-1)' } : undefined}
                            >
                                <MoreHorizontal size={17} />
                            </button>
                        </div>

                        {/* Segmented tabs */}
                        <div className="flow-header-tabs">
                            <SegmentedControl
                                pagerRef={scrollRef}
                                aria-label={t('tm.views')}
                                value={activeTab}
                                onChange={(tab) => {
                                    hapticPatterns.tap();
                                    lastTabRef.current = tab;
                                    setActiveTab(tab);
                                    scrollToView(tab);
                                }}
                                options={[
                                    { value: 'overview', label: t('tm.overview') },
                                    { value: 'matches', label: t('home.title') },
                                    { value: 'squad', label: t('mp.squad') },
                                ]}
                            />
                        </div>
                    </div>

                    {/* Dropdown menu */}
                    <GlassMenu open={menuOpen} zIndex={zBase + 4} onDismiss={() => {
                        hapticPatterns.tap();
                        setMenuOpen(false);
                    }}>
                        <a
                            className="menu-item"
                            href={`https://www.lzvcup.be/teams/detail/${team?.externalId || ''}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                                hapticPatterns.tap();
                                setMenuOpen(false);
                            }}
                            style={{ textDecoration: 'none' }}
                        >
                            <ExternalLink size={16} style={{ color: 'var(--text-2)' }} />
                            {t('tm.openLzv')}
                        </a>
                    </GlassMenu>

                    {/* Scrollable Tab Content */}
                    <div
                        ref={scrollRef}
                        onScroll={handleScroll}
                        onTouchStart={() => {
                            // A manual swipe takes over from any tap-driven scroll.
                            programmaticScrollRef.current = null;
                        }}
                        className="scrollbar-hide"
                        style={{
                            display: 'flex',
                            width: '100%',
                            flex: 1,
                            overflowX: 'auto',
                            overflowY: 'hidden',
                            scrollSnapType: 'x mandatory',
                            scrollBehavior: 'smooth',
                        }}
                    >
                        {/* Overview Tab */}
                        <div data-view="overview" className="scrollbar-hide" style={paneStyle}>
                            <div className="flow-body-inner">
                                {/* Team header */}
                                <div className="panel" style={{ padding: 16, display: 'flex', gap: 14, alignItems: 'center', marginBottom: 'var(--sp-5)' }}>
                                    {team?.imageBase64 ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={team.imageBase64}
                                            alt={team?.name || ''}
                                            onClick={() => {
                                                hapticPatterns.tap();
                                                setShowImage(true);
                                            }}
                                            style={{
                                                width: 56,
                                                height: 56,
                                                borderRadius: 12,
                                                objectFit: 'cover',
                                                border: '1px solid var(--border-hairline)',
                                                cursor: 'zoom-in',
                                                flexShrink: 0,
                                            }}
                                        />
                                    ) : (
                                        <div
                                            className="flex-center"
                                            style={{
                                                width: 56,
                                                height: 56,
                                                borderRadius: 12,
                                                background: 'var(--bg-subtle)',
                                                border: '1px solid var(--border-hairline)',
                                                fontSize: '1.4rem',
                                                fontWeight: 600,
                                                color: 'var(--text-2)',
                                                flexShrink: 0,
                                            }}
                                        >
                                            {team?.name?.charAt(0) || ''}
                                        </div>
                                    )}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <h3
                                            style={{
                                                fontSize: 'var(--fs-base)',
                                                fontWeight: 600,
                                                letterSpacing: '-0.01em',
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                            }}
                                        >
                                            {team?.name || ''}
                                        </h3>
                                        {team?.leagueName && (
                                            <p style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3, fontSize: 'var(--fs-2xs)', color: 'var(--text-3)' }}>
                                                <Trophy size={11} />
                                                {team.leagueName}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Season stats */}
                                {team.rank !== undefined && (
                                    <ListSection label={t('tm.season')}>
                                        <MetricRow
                                            label={t('tm.rank')}
                                            value={
                                                <span style={{ color: team.rank === 1 ? 'var(--warn)' : undefined }}>
                                                    #{team.rank}
                                                </span>
                                            }
                                        />
                                        <MetricRow label={t('tm.points')} value={team.points || 0} />
                                        <MetricRow
                                            label={t('tm.record')}
                                            value={`${team.wins || 0}-${team.draws || 0}-${team.losses || 0}`}
                                        />
                                        <MetricRow
                                            label={t('tm.gd')}
                                            value={
                                                <span style={{ color: (team.goalDifference || 0) >= 0 ? 'var(--ok)' : 'var(--no)' }}>
                                                    {(team.goalDifference || 0) >= 0 ? '+' : ''}
                                                    {team.goalDifference || 0}
                                                </span>
                                            }
                                        />
                                    </ListSection>
                                )}

                                {/* Recent form */}
                                {(loadingMatches || recentForm.length > 0) && (
                                    <ListSection label={t('tm.form')}>
                                        <div className="row row-static" style={{ gap: 7 }}>
                                            {loadingMatches
                                                ? Array.from({ length: 5 }).map((_, i) => (
                                                    <div key={i} className="skeleton" style={{ width: 32, height: 32, borderRadius: 8 }} />
                                                ))
                                                : recentForm.map((result, i) => (
                                                    <span
                                                        key={i}
                                                        className="flex-center t-num"
                                                        style={{
                                                            width: 32,
                                                            height: 32,
                                                            borderRadius: 8,
                                                            fontSize: 'var(--fs-2xs)',
                                                            fontWeight: 600,
                                                            color: result === 'W' ? 'var(--ok)' : result === 'L' ? 'var(--no)' : 'var(--warn)',
                                                            background: `rgb(var(--${result === 'W' ? 'ok' : result === 'L' ? 'no' : 'warn'}-rgb) / 0.13)`,
                                                            border: `1px solid rgb(var(--${result === 'W' ? 'ok' : result === 'L' ? 'no' : 'warn'}-rgb) / 0.26)`,
                                                        }}
                                                    >
                                                        {t(outcomeLetters[result])}
                                                    </span>
                                                ))}
                                        </div>
                                    </ListSection>
                                )}

                                {/* Goal profile */}
                                <ListSection label={t('tm.goalProfile')}>
                                    <MetricRow label={t('pd.played')} value={team.matchesPlayed || 0} />
                                    <MetricRow
                                        label={t('tm.goalsFor')}
                                        value={<span style={{ color: 'var(--ok)' }}>{team.goalsFor || 0}</span>}
                                    />
                                    <MetricRow
                                        label={t('tm.goalsAgainst')}
                                        value={<span style={{ color: 'var(--no)' }}>{team.goalsAgainst || 0}</span>}
                                    />
                                </ListSection>

                                {/* Win rate */}
                                <ListSection label={t('tm.winRate')}>
                                    <div className="row row-static" style={{ alignItems: 'center', gap: 14, paddingTop: 12, paddingBottom: 12 }}>
                                        <span
                                            className="t-num"
                                            style={{ fontSize: 'var(--fs-xl)', fontWeight: 600, color: 'var(--ok)', flexShrink: 0 }}
                                        >
                                            {winRate}%
                                        </span>
                                        <span style={{ flex: 1, minWidth: 0 }}>
                                            <span style={{ display: 'block', fontSize: 'var(--fs-xs)', fontWeight: 600 }}>
                                                {t('tm.won', { n: team.wins || 0, count: team.matchesPlayed || 0 })}
                                            </span>
                                            <span style={{ display: 'block', fontSize: 'var(--fs-3xs)', color: 'var(--text-3)', marginTop: 1 }}>
                                                {t('tm.wins', { count: team.wins || 0 })} · {t('tm.draws', { count: team.draws || 0 })} · {t('tm.losses', { count: team.losses || 0 })}
                                            </span>
                                            <span style={{ display: 'block', marginTop: 6, height: 5, borderRadius: 'var(--r-full)', background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                                                <motion.span
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${winRate}%` }}
                                                    transition={{ duration: 0.5, ease: 'easeOut' }}
                                                    style={{ display: 'block', height: '100%', background: 'var(--ok)', borderRadius: 'var(--r-full)' }}
                                                />
                                            </span>
                                        </span>
                                    </div>
                                </ListSection>

                                {/* Team info */}
                                {(team.colors || team.manager || team.description) && (
                                    <ListSection label={t('tm.info')}>
                                        {team.colors && <Row icon={<Palette size={15} />} title={team.colors} />}
                                        {team.manager && (
                                            <Row icon={<UserCircle size={15} />} title={team.manager} subtitle={t('tm.manager')} />
                                        )}
                                        {team.description && (
                                            <div className="row row-static">
                                                <p style={{ fontSize: 'var(--fs-2xs)', color: 'var(--text-2)', fontStyle: 'italic', lineHeight: 1.5 }}>
                                                    &ldquo;{team.description}&rdquo;
                                                </p>
                                            </div>
                                        )}
                                    </ListSection>
                                )}
                            </div>
                        </div>

                        {/* Matches Tab */}
                        <div data-view="matches" className="scrollbar-hide" style={paneStyle}>
                            <div className="flow-body-inner">
                                {loadingMatches ? (
                                    <div className="flex-center" style={{ padding: 40 }}>
                                        <div className="spinner" />
                                    </div>
                                ) : matches.length === 0 ? (
                                    <EmptyState title={t('home.empty')} compact />
                                ) : (
                                    <div className="list-section">
                                        {[...matches]
                                            .sort((a, b) => parseDateToTimestamp(a.date) - parseDateToTimestamp(b.date))
                                            .map(match => (
                                                <MatchRow
                                                    key={match.externalId}
                                                    match={match}
                                                    teamName={team?.name || ''}
                                                    onOpen={() => {
                                                        hapticPatterns.tap();
                                                        if (typeof match.resultId === 'number') {
                                                            onSelectMatch(match.resultId);
                                                        }
                                                    }}
                                                />
                                            ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Squad Tab */}
                        <div data-view="squad" className="scrollbar-hide" style={paneStyle}>
                            <div className="flow-body-inner">
                                {loadingPlayers ? (
                                    <div className="flex-center" style={{ padding: 40 }}>
                                        <div className="spinner" />
                                    </div>
                                ) : sortedPlayers.length > 0 ? (
                                    <div className="list-section">
                                        {sortedPlayers.map((player, i) => (
                                            <div key={player.externalId} className="row row-static" style={{ minHeight: 52 }}>
                                                <span
                                                    className="flex-center t-num"
                                                    style={{
                                                        width: 28,
                                                        height: 28,
                                                        borderRadius: '50%',
                                                        background: i < 3 ? 'rgb(var(--warn-rgb) / 0.14)' : 'var(--bg-subtle)',
                                                        color: i < 3 ? 'var(--warn)' : 'var(--text-2)',
                                                        fontSize: '0.7rem',
                                                        fontWeight: 600,
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    {player.number || i + 1}
                                                </span>
                                                <span style={{ flex: 1, minWidth: 0 }}>
                                                    <span
                                                        style={{
                                                            display: 'block',
                                                            fontSize: 'var(--fs-xs)',
                                                            fontWeight: 500,
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            whiteSpace: 'nowrap',
                                                        }}
                                                    >
                                                        {player.name}
                                                    </span>
                                                    <span className="t-num" style={{ display: 'block', fontSize: 'var(--fs-3xs)', color: 'var(--text-3)', marginTop: 1 }}>
                                                        {t('c.matches', { count: player.gamesPlayed })}
                                                    </span>
                                                </span>
                                                <span className="t-num" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--text-2)', flexShrink: 0 }}>
                                                    <span style={{ color: 'var(--ok)', fontWeight: 600 }}>{player.goals}</span> {t('tm.g')}
                                                    {' · '}
                                                    <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{player.assists}</span> {t('tm.a')}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <EmptyState title={t('tm.noStats')} compact />
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Full Image Overlay */}
                    <AnimatePresence>
                        {showImage && team?.imageBase64 && (
                            <motion.div
                                className="backdrop flex-center"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                onClick={() => {
                                    hapticPatterns.tap();
                                    setShowImage(false);
                                }}
                                style={{ zIndex: zBase + 6, padding: 20 }}
                            >
                                <motion.img
                                    initial={{ scale: 0.9 }}
                                    animate={{ scale: 1 }}
                                    exit={{ scale: 0.9 }}
                                    src={team.imageBase64}
                                    alt={team?.name || t('lg.team')}
                                    style={{
                                        maxWidth: '100%',
                                        maxHeight: '80vh',
                                        borderRadius: 'var(--r-lg)',
                                        objectFit: 'contain',
                                    }}
                                />
                                <button
                                    className="icon-action press"
                                    onClick={() => {
                                        hapticPatterns.tap();
                                        setShowImage(false);
                                    }}
                                    aria-label={t('c.close')}
                                    style={{ position: 'absolute', top: 'calc(var(--safe-top) + 16px)', right: 16 }}
                                >
                                    <X size={16} />
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}

function MatchRow({ match, teamName, onOpen }: { match: ScraperMatch; teamName: string; onOpen: () => void }) {
    const { t } = useLanguage();
    if (!teamName || !match) {
        return (
            <div className="row row-static" style={{ opacity: 0.5 }}>
                <span className="t-caption">{t('c.loading')}</span>
            </div>
        );
    }

    const isPlayed = match.status === 'Played';
    const isHome = isHomeTeamForMatch(teamName, match.homeTeam, match.awayTeam);
    const opponent = isHome ? match.awayTeam : match.homeTeam;
    const teamScore = isHome ? match.homeScore : match.awayScore;
    const opponentScore = isHome ? match.awayScore : match.homeScore;
    const isForfait = match.forfait === true;

    const result = teamScore > opponentScore ? 'W' : teamScore < opponentScore ? 'L' : 'D';
    const resultColor = result === 'W' ? 'var(--ok)' : result === 'L' ? 'var(--no)' : 'var(--warn)';
    const resultToken = result === 'W' ? 'ok' : result === 'L' ? 'no' : 'warn';

    const dateStr = formatDateSafe(match.date, { day: 'numeric', month: 'short' }, t('tm.tbd'));
    const timeStr = formatTimeSafe(match.date, { hour: '2-digit', minute: '2-digit' }, t('tm.tbd'));

    const hasDetail = isPlayed && !isForfait && typeof match.resultId === 'number';
    const RowTag = hasDetail ? 'button' : 'div';

    return (
        <RowTag
            className={hasDetail ? 'row' : 'row row-static'}
            style={{ minHeight: 52, opacity: isForfait ? 0.75 : 1 }}
            {...(hasDetail && { type: 'button' as const, onClick: onOpen })}
        >
            <span
                className="flex-center t-num"
                style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    background: isForfait
                        ? 'rgb(var(--no-rgb) / 0.12)'
                        : !isPlayed
                            ? 'rgb(var(--accent-rgb) / 0.12)'
                            : `rgb(var(--${resultToken}-rgb) / 0.12)`,
                    color: isForfait ? 'var(--no)' : !isPlayed ? 'var(--accent)' : resultColor,
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    flexShrink: 0,
                }}
                aria-label={isForfait ? t('c.forfait') : !isPlayed ? t('tm.scheduled') : t(outcomeLabels[result])}
            >
                {isForfait ? 'F' : !isPlayed ? <Calendar size={13} /> : t(outcomeLetters[result])}
            </span>

            <span style={{ flex: 1, minWidth: 0 }}>
                <span
                    style={{
                        display: 'block',
                        fontSize: 'var(--fs-xs)',
                        fontWeight: 500,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {opponent}
                </span>
                <span
                    className="t-num"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        marginTop: 1,
                        fontSize: 'var(--fs-3xs)',
                        color: 'var(--text-3)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                    }}
                >
                    <span style={{ display: 'inline-flex', alignItems: 'center', opacity: 0.6 }} aria-label={isHome ? t('tm.home') : t('tm.away')}>
                        {isHome ? <Home size={10} strokeWidth={2} /> : <Navigation size={10} strokeWidth={2} />}
                    </span>
                    <span>{dateStr} · {timeStr}</span>
                    {match.location && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>· {match.location}</span>}
                </span>
            </span>

            {(isPlayed || isForfait) && (
                <span
                    className="t-num"
                    style={{
                        fontSize: isForfait ? 'var(--fs-3xs)' : 'var(--fs-sm)',
                        fontWeight: 600,
                        color: isForfait ? 'var(--no)' : resultColor,
                        flexShrink: 0,
                    }}
                >
                    {isForfait ? t('c.forfait') : `${teamScore} - ${opponentScore}`}
                </span>
            )}
            {/* Always takes its space next to a result, so scores and "Forfait" end on one line. */}
            {(isPlayed || isForfait) && (
                <ChevronRight
                    size={15}
                    aria-hidden
                    style={{ color: 'var(--text-3)', flexShrink: 0, marginLeft: -4, visibility: hasDetail ? undefined : 'hidden' }}
                />
            )}
        </RowTag>
    );
}
