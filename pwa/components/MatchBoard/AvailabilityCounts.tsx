'use client';

import { useLanguage } from '@/lib/i18n';

interface AvailabilityCountsProps {
    present: number;
    maybe: number;
    notPresent: number;
    unknown: number;
    /** Players who never answered this season. */
    inactive: number;
}

const items = [
    { key: 'present', labelKey: 'att.in', tone: 'ok' },
    { key: 'maybe', labelKey: 'att.maybe', tone: 'warn' },
    { key: 'notPresent', labelKey: 'att.out', tone: 'no' },
    { key: 'unknown', labelKey: 'att.none', tone: 'tbd' },
] as const;

/** Compact category counts shown when full player names are hidden. */
export default function AvailabilityCounts({
    present,
    maybe,
    notPresent,
    unknown,
    inactive,
}: AvailabilityCountsProps) {
    const { t } = useLanguage();
    const values = { present, maybe, notPresent, unknown };

    return (
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }} aria-label={t('att.counts')}>
            {items.map(({ key, labelKey, tone }) => (
                <span key={key} className="chip" data-tone={tone}>
                    <span>{t(labelKey)}</span>
                    <span className="t-num" style={{ fontWeight: 600 }}>{values[key]}</span>
                </span>
            ))}
            {inactive > 0 && <span className="chip">{t('att.inactiveMore', { count: inactive })}</span>}
        </div>
    );
}
