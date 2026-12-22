'use client';

import { useState } from 'react';
import { Calendar, MapPin, Share2, Copy, Check } from 'lucide-react';
import Sheet from '../../ui/Sheet';
import { formatMatchDate, formatTimeSafe } from '@/lib/dateUtils';
import { useLanguage } from '@/lib/i18n';
import { matchLink } from '@/lib/matchLink';
import type { MatchResult } from '@/lib/mockData';
import { squadStatusLabel, type SquadStatus } from '@/lib/squadStatus';
import { hapticPatterns } from '@/lib/haptic';

interface MatchShareSheetProps {
    open: boolean;
    onClose: () => void;
    matchId: number;
    matchName: string;
    dateObj: Date;
    location?: string;
    counts: { in: number; maybe: number; out: number; noResponse: number };
    /** Final score, once played. */
    result: Pick<MatchResult, 'homeScore' | 'awayScore'> | null;
    forfait: boolean;
    /** Null once the match can't be answered anymore. */
    squadStatus: SquadStatus | null;
    /** Names of players who still have to answer. */
    waitingFor: string[];
    /** Above the match page it opens from. */
    zIndex: number;
}

/**
 * Shares a match, or reminds whoever hasn't answered: a preview of what the
 * recipient gets, with Web Share as the primary action and copy as fallback.
 */
export default function MatchShareSheet({
    open,
    onClose,
    matchId,
    matchName,
    dateObj,
    location,
    counts,
    result,
    forfait,
    squadStatus,
    waitingFor,
    zIndex,
}: MatchShareSheetProps) {
    const { t } = useLanguage();
    const [copied, setCopied] = useState(false);
    const [shareFailed, setShareFailed] = useState(false);
    // Derived state: reset the action feedback whenever the sheet reopens.
    const [prevOpen, setPrevOpen] = useState(false);
    if (prevOpen !== open) {
        setPrevOpen(open);
        if (open) {
            setCopied(false);
            setShareFailed(false);
        }
    }

    const dateText = formatMatchDate(dateObj);
    const timeText = formatTimeSafe(dateObj);
    // Card and shared text use the same "A vs B" display name.
    const displayMatchName = matchName.replace(/\s*-\s*/g, ' vs ');

    const chips = [
        { tone: 'ok', label: t('att.in'), count: counts.in },
        { tone: 'warn', label: t('att.maybe'), count: counts.maybe },
        { tone: 'no', label: t('att.out'), count: counts.out },
        { tone: 'tbd', label: t('att.none'), count: counts.noResponse },
    ];
    const statusLine = squadStatus && (squadStatus.missing > 0
        ? t('enough.shortLong', { count: squadStatus.missing })
        : squadStatusLabel(t, squadStatus));
    const waitingLine = waitingFor.length > 0 ? t('share.waitingFor', { names: waitingFor.join(', ') }) : null;
    const link = open ? matchLink(matchId) : '';

    const details = [
        `⚽ ${displayMatchName}${result ? ` · ${result.homeScore}–${result.awayScore}` : ''}`,
        `🗓 ${dateText} · ${timeText}`,
        location && `📍 ${location}`,
        forfait && `🏳️ ${t('c.forfait')}`,
    ];
    const squad = [
        chips.slice(0, 3).map(({ label, count }) => `${label}: ${count}`).join(' · '),
        statusLine,
        waitingLine,
    ];
    // Only a match people can still answer asks for one; others just get the link.
    const shareText = [details, squad, [squadStatus ? `${t('share.cta')}: ${link}` : link]]
        .map((lines) => lines.filter(Boolean).join('\n'))
        .join('\n\n');

    const handleShare = async () => {
        hapticPatterns.tap();
        if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
            // No Web Share (desktop): copy and stay open so "Copied!" is visible.
            await copyToClipboard();
            return;
        }
        try {
            await navigator.share({
                title: displayMatchName,
                text: shareText,
            });
            onClose();
        } catch (error) {
            // AbortError = the user dismissed the OS sheet; anything else falls back to copy.
            if (error instanceof DOMException && error.name === 'AbortError') return;
            await copyToClipboard();
        }
    };

    const copyToClipboard = async () => {
        try {
            await navigator.clipboard.writeText(shareText);
            setCopied(true);
            hapticPatterns.success();
        } catch {
            setShareFailed(true);
        }
    };

    return (
        <Sheet open={open} onClose={onClose} title={t(waitingFor.length > 0 ? 'enough.remind' : 'mp.shareCard')} zIndex={zIndex}>
            {/* Match card preview */}
            <div
                className="panel"
                style={{
                    padding: '16px 16px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    marginBottom: 14,
                }}
            >
                <span style={{ fontSize: 'var(--fs-base)', fontWeight: 600, lineHeight: 1.25 }}>
                    {displayMatchName}
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <span className="t-caption" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Calendar size={13} style={{ color: 'var(--text-3)', flexShrink: 0 }} aria-hidden />
                        {dateText} · {timeText}
                    </span>
                    {location && (
                        <span className="t-caption" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <MapPin size={13} style={{ color: 'var(--text-3)', flexShrink: 0 }} aria-hidden />
                            {location}
                        </span>
                    )}
                </div>
                <div
                    style={{
                        display: 'flex',
                        gap: 6,
                        flexWrap: 'wrap',
                        paddingTop: 4,
                    }}
                >
                    {chips.map(({ tone, label, count }) => (
                        <span key={tone} className="chip" data-tone={tone}>{`${label} ${count}`}</span>
                    ))}
                </div>
                {statusLine && (
                    <p style={{ fontSize: 'var(--fs-xs)', fontWeight: 600 }}>{statusLine}</p>
                )}
                {waitingLine && (
                    <p className="t-caption" style={{ lineHeight: 1.5 }}>{waitingLine}</p>
                )}
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button type="button" className="btn btn-primary" onClick={handleShare}>
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%' }}>
                        <Share2 size={15} aria-hidden />
                        {t('mp.share')}
                    </span>
                </button>
                <button type="button" className="btn btn-quiet" onClick={copyToClipboard}>
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%' }}>
                        {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
                        {copied ? t('mp.copied') : t('mp.copyText')}
                    </span>
                </button>
                {shareFailed && (
                    <p className="t-caption" style={{ color: 'var(--no)', textAlign: 'center' }}>
                        {t('mp.copyFailed')}
                    </p>
                )}
            </div>
        </Sheet>
    );
}
