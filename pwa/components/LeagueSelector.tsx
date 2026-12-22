'use client';

import { useState, useMemo } from 'react';
import { ChevronDown, ChevronRight, Check } from 'lucide-react';
import type { ScraperTeam } from '@/lib/useData';
import { hapticPatterns } from '@/lib/haptic';
import Sheet from './ui/Sheet';
import { useLanguage } from '@/lib/i18n';

interface LeagueSelectorProps {
    leagues: string[];
    selectedLeague: string;
    onSelect: (league: string) => void;
    teamsData: ScraperTeam[];
    showTrigger?: boolean;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}

export default function LeagueSelector({
    leagues,
    selectedLeague,
    onSelect,
    teamsData,
    showTrigger = true,
    open,
    onOpenChange,
}: LeagueSelectorProps) {
    const { t } = useLanguage();
    const [internalOpen, setInternalOpen] = useState(false);
    const isControlled = open !== undefined;
    const showModal = isControlled ? open : internalOpen;

    const setModalOpen = (next: boolean) => {
        if (!isControlled) {
            setInternalOpen(next);
        }
        onOpenChange?.(next);
    };

    // Calculate stats per league
    const leagueStats = useMemo(() => {
        const stats: Record<string, { teamCount: number }> = {};
        leagues.forEach(league => {
            const teamCount = teamsData.filter(team => team.leagueName === league).length;
            stats[league] = { teamCount };
        });
        return stats;
    }, [leagues, teamsData]);

    const handleSelect = (league: string) => {
        hapticPatterns.tap();
        onSelect(league);
        setModalOpen(false);
    };

    return (
        <>
            {/* Trigger Button */}
            {showTrigger && (
                <button
                    className="row panel press"
                    onClick={() => {
                        hapticPatterns.tap();
                        setModalOpen(true);
                    }}
                    style={{ justifyContent: 'space-between', borderRadius: 'var(--r-sm)' }}
                >
                    <span style={{ fontWeight: 600 }}>{selectedLeague || t('lg.select')}</span>
                    <ChevronDown size={16} style={{ color: 'var(--text-3)' }} />
                </button>
            )}

            <Sheet
                open={!!showModal}
                onClose={() => {
                    hapticPatterns.tap();
                    setModalOpen(false);
                }}
                title={t('lg.select')}
            >
                <div className="list-section" role="listbox" aria-label={t('lg.leagues')}>
                    {leagues.map((league) => {
                        const isSelected = league === selectedLeague;
                        const stats = leagueStats[league];

                        return (
                            <button
                                key={league}
                                className="row"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => handleSelect(league)}
                            >
                                <span style={{ flex: 1, minWidth: 0 }}>
                                    <span
                                        style={{
                                            display: 'block',
                                            fontWeight: 600,
                                            fontSize: 'var(--fs-sm)',
                                            color: isSelected ? 'var(--text-1)' : 'var(--text-2)',
                                        }}
                                    >
                                        {league}
                                    </span>
                                    <span style={{ display: 'block', fontSize: 'var(--fs-2xs)', color: 'var(--text-3)' }}>
                                        {t('lg.teams', { count: stats.teamCount })}
                                    </span>
                                </span>
                                {isSelected ? (
                                    <Check size={17} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                                ) : (
                                    <ChevronRight size={17} style={{ color: 'var(--text-3)', flexShrink: 0 }} />
                                )}
                            </button>
                        );
                    })}
                </div>
            </Sheet>
        </>
    );
}
