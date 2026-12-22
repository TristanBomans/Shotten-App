'use client';

import { useState, useEffect, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { useUpdateAttendance } from '@/lib/useData';
import { hapticPatterns } from '@/lib/haptic';
import { useNow } from '@/lib/useNow';
import { parseDate, formatMatchDate, formatTimeSafe, isMatchFinished } from '@/lib/dateUtils';
import type { Match, Player } from '@/lib/mockData';
import type { AttendanceStatus, RosterPlayer } from './types';
import Confetti from './Confetti';
import { buildRoster } from './roster';
import { ResponseControl } from '../ui/controls';
import AvailabilityCounts from './AvailabilityCounts';
import AvailabilityRoster from './AvailabilityRoster';
import { MatchResultBadge } from './MatchResult';
import MotmCardHint from '../Motm/MotmCardHint';
import AwayChip from '../Absences/AwayChip';
import { useLanguage } from '@/lib/i18n';
import { formatCountdown } from '@/lib/countdown';
import { getSquadStatus, squadStatusLabel } from '@/lib/squadStatus';

interface MatchSummaryProps {
    match: Match;
    currentPlayerId: number;
    allPlayers: Player[];
    /** Players who answered at least once this season (null: too early to tell). */
    activeIds: Set<number> | null;
    onUpdate: (matchId: number, newStatus: AttendanceStatus) => void;
    /** Marks the next upcoming match with a quiet emphasis treatment. */
    isNext?: boolean;
    /** Opens the match page (the caller pushes it on the navigation stack). */
    onOpenModal?: () => void;
}

/**
 * One dense, uniform availability panel per upcoming match. Every panel keeps
 * the roster breakdown and the player's one-tap response visible without any
 * extra interaction.
 */
export default function MatchSummary({
    match,
    currentPlayerId,
    allPlayers,
    activeIds,
    onUpdate,
    isNext = false,
    onOpenModal,
}: MatchSummaryProps) {
    const { t } = useLanguage();
    const { updating, updateAttendance } = useUpdateAttendance();
    const [showConfetti, setShowConfetti] = useState(false);
    const [showFullNames, setShowFullNames] = useState(() => {
        if (typeof window === 'undefined') return true;
        const stored = localStorage.getItem('showFullNames');
        return stored === null ? true : stored === 'true';
    });
    // Minute-level countdown; no per-second ticking in the list.
    const now = useNow(30_000);

    useEffect(() => {
        const handleShowFullNamesChanged = (event: Event) => {
            setShowFullNames((event as CustomEvent<boolean>).detail);
        };

        window.addEventListener('showFullNamesChanged', handleShowFullNamesChanged);
        return () => window.removeEventListener('showFullNamesChanged', handleShowFullNamesChanged);
    }, []);


    const dateObj = useMemo(() => parseDate(match.date) || new Date(0), [match.date]);
    const isPast = dateObj.getTime() < now;
    const isFinished = isMatchFinished(dateObj, now);
    const isForfait = match.forfait === true;
    const isToday = dateObj.toDateString() === new Date(now).toDateString();

    const roster: RosterPlayer[] = useMemo(() => buildRoster(match, allPlayers, activeIds), [match, allPlayers, activeIds]);

    const myStatus = (roster.find(p => p.id === currentPlayerId)?.status || 'Unknown') as AttendanceStatus | 'Unknown';
    const myAway = roster.find(p => p.id === currentPlayerId)?.away === true;
    const present = roster.filter(p => p.status === 'Present');
    const maybe = roster.filter(p => p.status === 'Maybe');
    const notPresent = roster.filter(p => p.status === 'NotPresent');
    const unknown = roster.filter(p => p.status === 'Unknown' && !p.inactive);
    const inactiveCount = roster.filter(p => p.inactive).length;
    const squadStatus = !isPast && !isForfait ? getSquadStatus(present.length, dateObj, now) : null;

    const dateStr = formatMatchDate(dateObj);
    const timeStr = formatTimeSafe(dateObj);

    const handleStatusUpdate = async (status: AttendanceStatus) => {
        hapticPatterns.tap();
        if (status === 'Present') {
            setShowConfetti(true);
            setTimeout(() => setShowConfetti(false), 1500);
        }
        try {
            await updateAttendance(match.id, currentPlayerId, status, () => {
                if (typeof window !== 'undefined' && 'navigator' in window && 'vibrate' in navigator) {
                    navigator.vibrate([50, 30, 50]);
                }
                onUpdate(match.id, status);
            });
        } catch {
            // Error handled in hook
        }
    };

    return (
        <div
            className="panel press"
            onClick={() => {
                hapticPatterns.tap();
                onOpenModal?.();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenModal?.();
                }
            }}
            aria-label={t('home.openMatch', { name: match.name.replace(/-/g, ' vs ') })}
            data-past={isFinished || undefined}
            data-forfait={isForfait || undefined}
            style={{
                position: 'relative',
                overflow: 'hidden',
                cursor: 'pointer',
                borderColor: isNext ? 'var(--border-strong)' : undefined,
            }}
        >
            <AnimatePresence>{showConfetti && <Confetti />}</AnimatePresence>

            <div style={{ padding: '10px 12px 12px' }}>
                {/* Meta row: date · time · countdown + response control */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        marginBottom: 7,
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            // One line high: a countdown that doesn't fit wraps out of
                            // sight instead of being cut off halfway.
                            flexWrap: 'wrap',
                            alignItems: 'baseline',
                            columnGap: 6,
                            height: 'calc(var(--fs-2xs) * 1.5)',
                            lineHeight: 1.5,
                            minWidth: 0,
                            flex: 1,
                            overflow: 'hidden',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {isNext && (
                            <span
                                style={{
                                    fontSize: 'var(--fs-2xs)',
                                    fontWeight: 500,
                                    color: 'var(--accent)',
                                    flexShrink: 0,
                                }}
                            >
                                {isToday ? t('home.today') : t('home.next')}
                            </span>
                        )}
                        <span
                            className="t-num"
                            style={{
                                fontSize: 'var(--fs-2xs)',
                                fontWeight: 600,
                                color: isFinished ? 'var(--text-2)' : undefined,
                                flexShrink: 0,
                            }}
                        >
                            {dateStr}
                        </span>
                        <span className="t-num" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--text-2)', flexShrink: 0 }}>
                            {timeStr}
                        </span>
                        {!isPast && (
                            <span
                                className="t-num"
                                role="timer"
                                aria-label={t('time.untilKickoff', { time: formatCountdown(t, dateObj.getTime() - now) })}
                                style={{ fontSize: 'var(--fs-3xs)', color: 'var(--text-3)', flexShrink: 0 }}
                            >
                                {formatCountdown(t, dateObj.getTime() - now)}
                            </span>
                        )}
                    </div>

                    {isForfait ? (
                        <span className="forfait-badge">{t('c.forfait')}</span>
                    ) : !isFinished ? (
                        <>
                            {myAway && <AwayChip />}
                            <ResponseControl
                                status={myStatus}
                                updating={updating as AttendanceStatus | null}
                                onSelect={handleStatusUpdate}
                                size="sm"
                            />
                        </>
                    ) : match.result ? (
                        <MatchResultBadge result={match.result} />
                    ) : (
                        <span className="t-caption" style={{ flexShrink: 0 }}>{t('home.noScore')}</span>
                    )}
                </div>

                {/* Teams */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 9 }}>
                    <h3
                        style={{
                            fontSize: 'var(--fs-sm)',
                            fontWeight: 600,
                            letterSpacing: '-0.01em',
                            lineHeight: 1.3,
                            color: isFinished ? 'var(--text-2)' : undefined,
                            minWidth: 0,
                            flex: 1,
                        }}
                    >
                        {match.name.replace(/-/g, ' — ')}
                    </h3>
                    <ChevronRight
                        size={14}
                        aria-hidden
                        style={{ color: 'var(--text-3)', opacity: 0.7, flexShrink: 0 }}
                    />
                </div>

                {/* Location + whether there are enough players */}
                {(match.location || squadStatus) && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: -5, marginBottom: 9 }}>
                        <p
                            className="t-num"
                            style={{
                                flex: 1,
                                minWidth: 0,
                                fontSize: 'var(--fs-3xs)',
                                color: 'var(--text-3)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                            }}
                        >
                            {match.location}
                        </p>
                        {squadStatus && (
                            <span className="chip" data-tone={squadStatus.tone} style={{ flexShrink: 0 }}>
                                {squadStatusLabel(t, squadStatus)}
                            </span>
                        )}
                    </div>
                )}

                {isFinished && <MotmCardHint match={match} currentPlayerId={currentPlayerId} />}

                <div className="match-past-dim">
                    {!showFullNames && (
                        <AvailabilityCounts
                            present={present.length}
                            maybe={maybe.length}
                            notPresent={notPresent.length}
                            unknown={unknown.length}
                            inactive={inactiveCount}
                        />
                    )}

                    {/* Roster breakdown */}
                    {showFullNames && (
                        <div
                            className="hairline-t"
                            style={{ marginTop: 9, paddingTop: 8 }}
                        >
                            <AvailabilityRoster
                                present={present}
                                maybe={maybe}
                                notPresent={notPresent}
                                unknown={unknown}
                                inactiveCount={inactiveCount}
                                currentPlayerId={currentPlayerId}
                            />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
