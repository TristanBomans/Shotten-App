'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ChevronRight, ExternalLink, Flag, MoreHorizontal } from 'lucide-react';
import { API_BASE_URL } from '@/lib/config';
import { formatDateSafe, formatTimeSafe } from '@/lib/dateUtils';
import { hapticPatterns } from '@/lib/haptic';
import { useLanguage } from '@/lib/i18n';
import { pageZIndex, useBackClose, useNavLevel } from '@/lib/navHistory';
import type { LzvLineupPlayer, LzvMatchDetailResponse } from '@/lib/supabase';
import FlowPage from '../ui/FlowPage';
import GlassMenu from '../ui/GlassMenu';
import { ListSection } from '../ui/ListSection';
import { EmptyState } from '../ui/controls';
import { MatchScoreboard } from '../MatchBoard/MatchResult';

interface LzvMatchDetailPageProps {
    resultId: number | null;
    open: boolean;
    onClose: () => void;
    /** LZV team id whose point of view sets the Win/Loss label. */
    perspectiveTeamId?: number | null;
    /** Shown in the header while the details load. */
    fallbackTitle?: string;
    /** Extra content for our own matches (e.g. the man of the match vote), below the score. */
    children?: ReactNode;
    /** Opens an LZV team's page in-app (adds a link under each lineup). */
    onOpenTeam?: (lzvTeamId: number) => void;
    /** Captain tool for our own matches: mark a played match as forfait (or undo it). */
    forfaitAction?: {
        forfait: boolean;
        busy?: boolean;
        onToggle: () => void;
    };
}

type LoadState =
    | { status: 'loading' }
    | { status: 'missing' }
    | { status: 'error' }
    | { status: 'ready'; detail: LzvMatchDetailResponse };

/** LZV stores Belgian wall-clock time as UTC; read it back as local time. */
function toWallClock(dateStr: string): string {
    return dateStr.replace(/[+-]\d{2}:\d{2}$/, '').replace('Z', '');
}

function sortLineup(lineup: LzvLineupPlayer[]) {
    return [...lineup].sort((a, b) => b.goals - a.goals || b.assists - a.assists);
}

/**
 * Result page for any LZV match: final score plus both lineups with goals and
 * assists, as scraped from lzvcup.be/results/detail/{id}.
 */
export default function LzvMatchDetailPage({
    resultId,
    open,
    onClose,
    perspectiveTeamId = null,
    fallbackTitle = 'Match',
    children,
    onOpenTeam,
    forfaitAction,
}: LzvMatchDetailPageProps) {
    const { t } = useLanguage();
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const [showMenu, setShowMenu] = useState(false);
    const zBase = pageZIndex(useNavLevel());
    useBackClose(open && showMenu, () => setShowMenu(false));

    // Back to the loading state whenever another match is opened.
    const requestKey = open && resultId !== null ? resultId : null;
    const [prevRequestKey, setPrevRequestKey] = useState(requestKey);
    if (requestKey !== prevRequestKey) {
        setPrevRequestKey(requestKey);
        if (requestKey !== null) setState({ status: 'loading' });
    }

    useEffect(() => {
        if (!open || resultId === null) return;
        let cancelled = false;

        fetch(`${API_BASE_URL}/api/lzv/match-detail/${resultId}`)
            .then(async (res) => {
                if (cancelled) return;
                if (res.status === 404) return setState({ status: 'missing' });
                if (!res.ok) throw new Error(`match detail ${res.status}`);
                setState({ status: 'ready', detail: await res.json() });
            })
            .catch((error) => {
                console.warn('Failed to load match detail:', error);
                if (!cancelled) setState({ status: 'error' });
            });

        return () => {
            cancelled = true;
        };
    }, [open, resultId]);

    const detail = state.status === 'ready' ? state.detail : null;
    const title = detail ? `${detail.homeTeam} vs ${detail.awayTeam}` : fallbackTitle;
    const subtitle = detail?.date
        ? [
            formatDateSafe(toWallClock(detail.date), { weekday: 'short', day: 'numeric', month: 'short' }),
            formatTimeSafe(toWallClock(detail.date)),
            detail.location,
        ].filter(Boolean).join(' · ')
        : undefined;

    return (
        <FlowPage
            open={open}
            title={title}
            subtitle={subtitle}
            onBack={() => {
                hapticPatterns.tap();
                onClose();
            }}
            headerActions={forfaitAction ? (
                <button
                    className="icon-action press"
                    onClick={() => {
                        hapticPatterns.tap();
                        setShowMenu(prev => !prev);
                    }}
                    aria-label={t('c.more')}
                    aria-expanded={showMenu}
                    style={showMenu ? { background: 'var(--bg-subtle-strong)', color: 'var(--text-1)' } : undefined}
                >
                    <MoreHorizontal size={17} />
                </button>
            ) : resultId !== null && (
                <button
                    className="icon-action press"
                    onClick={() => {
                        hapticPatterns.tap();
                        window.open(`https://www.lzvcup.be/results/detail/${resultId}`, '_blank');
                    }}
                    aria-label={t('tm.openLzv')}
                >
                    <ExternalLink size={15} />
                </button>
            )}
        >
            {state.status === 'loading' ? (
                <div className="flex-center" style={{ padding: 40 }}>
                    <div className="spinner" />
                </div>
            ) : state.status !== 'ready' || !detail ? (
                <>
                    {children}
                    <EmptyState
                        title={state.status === 'missing' ? t('md.missing') : t('md.failed')}
                        description={
                            state.status === 'missing'
                                ? t('md.missingDesc')
                                : t('md.failedDesc')
                        }
                    />
                </>
            ) : (
                <MatchDetailBody detail={detail} perspectiveTeamId={perspectiveTeamId} onOpenTeam={onOpenTeam}>
                    {children}
                </MatchDetailBody>
            )}

            {forfaitAction && (
                <GlassMenu open={showMenu} zIndex={zBase + 4} onDismiss={() => setShowMenu(false)}>
                    {resultId !== null && (
                        <button
                            className="menu-item"
                            onClick={() => {
                                hapticPatterns.tap();
                                window.open(`https://www.lzvcup.be/results/detail/${resultId}`, '_blank');
                                setShowMenu(false);
                            }}
                        >
                            <ExternalLink size={16} style={{ color: 'var(--text-2)' }} />
                            {t('tm.openLzv')}
                        </button>
                    )}
                    <div
                        className="t-caption"
                        role="presentation"
                        style={{
                            padding: '8px var(--sp-3) 4px',
                            borderTop: resultId !== null ? '1px solid var(--separator)' : undefined,
                            marginTop: resultId !== null ? 4 : 0,
                        }}
                    >
                        {t('mp.captain')}
                    </div>
                    <button
                        className="menu-item"
                        disabled={forfaitAction.busy}
                        onClick={() => {
                            hapticPatterns.tap();
                            setShowMenu(false);
                            forfaitAction.onToggle();
                        }}
                        style={forfaitAction.forfait ? undefined : { color: 'var(--no)' }}
                    >
                        <Flag size={16} style={{ color: forfaitAction.forfait ? 'var(--text-2)' : 'var(--no)' }} />
                        {forfaitAction.forfait ? t('mp.undoForfait') : t('mp.markForfait')}
                    </button>
                </GlassMenu>
            )}
        </FlowPage>
    );
}

function MatchDetailBody({
    detail,
    perspectiveTeamId,
    children,
    onOpenTeam,
}: {
    detail: LzvMatchDetailResponse;
    perspectiveTeamId: number | null;
    children?: ReactNode;
    onOpenTeam?: (lzvTeamId: number) => void;
}) {
    const hasScore = detail.homeScore !== null && detail.awayScore !== null;
    let outcome: 'W' | 'L' | 'D' | undefined;
    if (hasScore && perspectiveTeamId !== null) {
        const isHome = perspectiveTeamId === detail.homeTeamId;
        const isAway = perspectiveTeamId === detail.awayTeamId;
        if (isHome || isAway) {
            const own = isHome ? detail.homeScore! : detail.awayScore!;
            const other = isHome ? detail.awayScore! : detail.homeScore!;
            outcome = own > other ? 'W' : own < other ? 'L' : 'D';
        }
    }

    return (
        <>
            {hasScore && (
                <MatchScoreboard
                    result={{ homeScore: detail.homeScore!, awayScore: detail.awayScore!, outcome }}
                    homeTeam={detail.homeTeam}
                    awayTeam={detail.awayTeam}
                />
            )}
            {children}
            <LineupSection team={detail.homeTeam} lineup={detail.homeLineup} teamId={detail.homeTeamId} onOpenTeam={onOpenTeam} />
            <LineupSection team={detail.awayTeam} lineup={detail.awayLineup} teamId={detail.awayTeamId} onOpenTeam={onOpenTeam} />
        </>
    );
}

function LineupSection({
    team,
    lineup,
    teamId = null,
    onOpenTeam,
}: {
    team: string;
    lineup: LzvLineupPlayer[];
    teamId?: number | null;
    onOpenTeam?: (lzvTeamId: number) => void;
}) {
    const { t } = useLanguage();
    return (
        <ListSection label={team}>
            {lineup.length === 0 ? (
                <div className="row row-static">
                    <span className="t-caption">{t('md.noLineup')}</span>
                </div>
            ) : (
                sortLineup(lineup).map((player) => (
                    <div
                        key={`${player.playerId ?? player.name}`}
                        className="row row-static"
                        style={{ minHeight: 48 }}
                    >
                        <span
                            className="flex-center t-num"
                            style={{
                                width: 28,
                                height: 28,
                                borderRadius: '50%',
                                background: 'var(--bg-subtle)',
                                color: 'var(--text-2)',
                                fontSize: 'var(--fs-3xs)',
                                fontWeight: 600,
                                flexShrink: 0,
                            }}
                            aria-label={player.number !== null ? t('md.number', { n: player.number }) : undefined}
                        >
                            {player.number ?? '–'}
                        </span>
                        <span
                            style={{
                                flex: 1,
                                minWidth: 0,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                fontSize: 'var(--fs-xs)',
                                fontWeight: 500,
                            }}
                        >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {player.name}
                            </span>
                            {player.captain && (
                                <span className="chip" title={t('mp.captain')} aria-label={t('mp.captain')}>C</span>
                            )}
                        </span>
                        <span className="t-num" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--text-3)', flexShrink: 0 }}>
                            <span style={{ color: player.goals > 0 ? 'var(--ok)' : undefined, fontWeight: 600 }}>
                                {player.goals}
                            </span> {t('tm.g')}
                            {' · '}
                            <span style={{ color: player.assists > 0 ? 'var(--accent)' : undefined, fontWeight: 600 }}>
                                {player.assists}
                            </span> {t('tm.a')}
                        </span>
                    </div>
                ))
            )}
            {onOpenTeam && teamId !== null && (
                <button
                    type="button"
                    className="row"
                    onClick={() => {
                        hapticPatterns.tap();
                        onOpenTeam(teamId);
                    }}
                    style={{ minHeight: 44 }}
                >
                    <span style={{ flex: 1, fontSize: 'var(--fs-xs)', fontWeight: 500, color: 'var(--accent)', textAlign: 'left' }}>
                        {t('md.teamPage')}
                    </span>
                    <ChevronRight size={15} aria-hidden style={{ color: 'var(--text-3)', flexShrink: 0 }} />
                </button>
            )}
        </ListSection>
    );
}
