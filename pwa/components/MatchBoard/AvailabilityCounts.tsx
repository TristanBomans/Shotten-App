'use client';

import { useLanguage } from '@/lib/i18n';
import { attendanceIcons } from './attendanceIcons';

interface AvailabilityCountsProps {
    present: number;
    maybe: number;
    notPresent: number;
    unknown: number;
    /** Players who never answered this season. */
    inactive: number;
}

const answers = [
    { key: 'present', labelKey: 'att.in', tone: 'ok' },
    { key: 'maybe', labelKey: 'att.maybe', tone: 'warn' },
    { key: 'notPresent', labelKey: 'att.out', tone: 'no' },
] as const;

const silent = [
    { key: 'unknown', labelKey: 'att.none', color: 'var(--text-2)' },
    { key: 'inactive', labelKey: 'att.inactive', color: 'var(--text-3)' },
] as const;

/**
 * Compact category counts shown when full player names are hidden. Icons keep
 * it to one line: answers as chips, players without an answer quietly at the end.
 */
export default function AvailabilityCounts(counts: AvailabilityCountsProps) {
    const { t } = useLanguage();

    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }} role="group" aria-label={t('att.counts')}>
            {answers.map(({ key, labelKey, tone }) => {
                const Icon = attendanceIcons[key];
                return (
                    <span key={key} className="chip" data-tone={tone} role="img" aria-label={`${t(labelKey)}: ${counts[key]}`}>
                        <Icon size={11} strokeWidth={2.5} aria-hidden />
                        {counts[key]}
                    </span>
                );
            })}
            <span style={{ display: 'flex', gap: 10, marginLeft: 'auto', fontSize: 'var(--fs-3xs)' }}>
                {silent.map(({ key, labelKey, color }) => {
                    if (key === 'inactive' && counts.inactive === 0) return null;
                    const Icon = attendanceIcons[key];
                    return (
                        <span
                            key={key}
                            className="t-num"
                            role="img"
                            aria-label={`${t(labelKey)}: ${counts[key]}`}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color }}
                        >
                            <Icon size={11} strokeWidth={2.5} aria-hidden />
                            {counts[key]}
                        </span>
                    );
                })}
            </span>
        </div>
    );
}
