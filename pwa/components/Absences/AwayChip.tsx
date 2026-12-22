'use client';

import { CalendarOff } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';

/** Small "Away" marker for an answer that an absence period filled in. */
export default function AwayChip({ label, subtle = false }: { label?: string; subtle?: boolean }) {
    const { t } = useLanguage();
    return (
        <span className="away-chip" data-subtle={subtle || undefined} title={t('aw.chipTitle')}>
            <CalendarOff size={10} strokeWidth={2.25} aria-hidden />
            {label ?? t('aw.chip')}
        </span>
    );
}
