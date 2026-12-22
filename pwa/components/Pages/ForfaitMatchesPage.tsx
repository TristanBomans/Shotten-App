'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, Flag } from 'lucide-react';
import { hapticPatterns } from '@/lib/haptic';
import { useNow } from '@/lib/useNow';
import { API_BASE_URL } from '@/lib/config';
import type { Match } from '@/lib/mockData';
import { parseDate, formatMatchDate } from '@/lib/dateUtils';
import FlowPage from '../ui/FlowPage';
import { Switch, StatusChip, EmptyState } from '../ui/controls';
import { useLanguage } from '@/lib/i18n';
import ConfirmDialog from '../ui/ConfirmDialog';

interface ForfaitMatchesPageProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function ForfaitMatchesPage({ isOpen, onClose }: ForfaitMatchesPageProps) {
    const [matches, setMatches] = useState<Match[]>([]);
    const [loading, setLoading] = useState(isOpen);
    const [showPast, setShowPast] = useState(false);
    const [confirmMatch, setConfirmMatch] = useState<Match | null>(null);
    const { t } = useLanguage();
    const now = useNow();

    // Show the spinner again each time the page opens.
    const [wasOpen, setWasOpen] = useState(isOpen);
    if (isOpen !== wasOpen) {
        setWasOpen(isOpen);
        if (isOpen) setLoading(true);
    }

    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;
        fetch(`${API_BASE_URL}/api/Matches`)
            .then((res) => {
                if (!res.ok) throw new Error('Failed to fetch matches');
                return res.json() as Promise<Match[]>;
            })
            .then((data) => {
                if (cancelled) return;
                data.sort((a, b) => matchTime(a) - matchTime(b));
                setMatches(data);
            })
            .catch((e) => console.error('Failed to fetch matches for forfait:', e))
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [isOpen]);

    // Upcoming: soonest first. Past: most recent first, collapsed by default.
    const upcoming = matches.filter(m => matchTime(m) > now);
    const past = matches.filter(m => matchTime(m) <= now).reverse();

    const toggleForfait = async (matchId: number, currentForfait: boolean) => {
        const newForfait = !currentForfait;

        // Optimistic update: update UI immediately
        setMatches(prev => prev.map(m =>
            m.id === matchId ? { ...m, forfait: newForfait } : m
        ));

        try {
            const res = await fetch(`${API_BASE_URL}/api/Matches/${matchId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ forfait: newForfait }),
            });
            if (!res.ok) throw new Error('Failed to update forfait');

            hapticPatterns.success();
        } catch (e) {
            console.error('Failed to toggle forfait:', e);
            // Revert on error
            setMatches(prev => prev.map(m =>
                m.id === matchId ? { ...m, forfait: currentForfait } : m
            ));
            hapticPatterns.error();
        }
    };

    const renderRow = (match: Match) => {
        const matchDate = parseDate(match.date);
        const dateStr = matchDate ? formatMatchDate(matchDate, match.date) : match.date;
        const isUpcoming = matchDate ? matchDate.getTime() > now : false;
        const isForfait = match.forfait || false;

        return (
            <div key={match.id} className="row row-static" style={{ minHeight: 56 }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                    <span
                        style={{
                            display: 'block',
                            fontWeight: 600,
                            fontSize: 'var(--fs-sm)',
                            color: isForfait ? 'var(--no)' : 'var(--text-1)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {match.name.replace(/-/g, ' vs ')}
                    </span>
                    <span
                        className="t-num"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 7,
                            marginTop: 2,
                            fontSize: 'var(--fs-2xs)',
                            color: isUpcoming ? 'var(--accent)' : 'var(--text-3)',
                        }}
                    >
                        {dateStr}
                        {isUpcoming && <StatusChip tone="accent">{t('c.upcoming')}</StatusChip>}
                    </span>
                </span>
                <Switch
                    checked={isForfait}
                    onChange={() => isForfait ? toggleForfait(match.id, true) : setConfirmMatch(match)}
                    aria-label={`${t('c.forfait')} ${match.name}`}
                />
            </div>
        );
    };

    return (
        <FlowPage
            open={isOpen}
            title={t('cap.forfaitPage')}
            subtitle={t('cap.forfaitPageSub')}
            onBack={onClose}
        >
            {loading ? (
                <div className="flex-center" style={{ padding: 48 }}>
                    <div className="spinner" />
                </div>
            ) : matches.length === 0 ? (
                <EmptyState icon={<Flag size={20} />} title={t('home.empty')} />
            ) : (
                <>
                    {upcoming.length > 0 && (
                        <>
                            <div className="section-label">
                                <span>{t('c.upcoming')}</span>
                                <span className="t-num">{upcoming.length}</span>
                            </div>
                            <div className="list-section">{upcoming.map(renderRow)}</div>
                        </>
                    )}
                    {past.length > 0 && (
                        <div className="list-section" style={{ marginTop: upcoming.length > 0 ? 'var(--sp-6)' : 0 }}>
                            <button
                                className="row"
                                aria-expanded={showPast}
                                onClick={() => {
                                    hapticPatterns.tap();
                                    setShowPast(prev => !prev);
                                }}
                            >
                                <span style={{ flex: 1, fontWeight: 600 }}>{t('cap.past')}</span>
                                <span className="t-num" style={{ color: 'var(--text-3)', fontSize: 'var(--fs-xs)' }}>
                                    {past.length}
                                </span>
                                <ChevronDown
                                    size={16}
                                    style={{
                                        color: 'var(--text-3)',
                                        transform: showPast ? 'rotate(180deg)' : undefined,
                                        transition: 'transform var(--t-fast)',
                                    }}
                                />
                            </button>
                            {showPast && past.map(renderRow)}
                        </div>
                    )}
                </>
            )}
            <ConfirmDialog
                open={isOpen && confirmMatch !== null}
                title={t('mp.forfaitTitle')}
                body={t('mp.forfaitBody', { match: confirmMatch?.name.replace(/-/g, ' vs ') ?? '' })}
                confirmLabel={t('mp.forfaitConfirm')}
                onConfirm={() => {
                    if (confirmMatch) void toggleForfait(confirmMatch.id, false);
                    setConfirmMatch(null);
                }}
                onCancel={() => setConfirmMatch(null)}
            />
        </FlowPage>
    );
}

function matchTime(match: Match): number {
    return parseDate(match.date)?.getTime() ?? 0;
}
