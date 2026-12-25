'use client';

import { useCallback, useEffect, useState } from 'react';
import { CalendarOff } from 'lucide-react';
import { hapticPatterns } from '@/lib/haptic';
import { fetchAbsences, formatAbsenceRange, todayKey, type Absence } from '@/lib/absences';
import { Row } from '../ui/ListSection';
import { StatusChip } from '../ui/controls';
import AbsencesPage from './AbsencesPage';
import { useLanguage } from '@/lib/i18n';

/** Settings row for away periods, with the next one as its value. */
export default function AbsencesSettingsRow({ playerId }: { playerId: number }) {
    const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const [absences, setAbsences] = useState<Absence[] | null>(null);

    const refresh = useCallback(() => {
        fetchAbsences(playerId).then(setAbsences).catch(() => setAbsences(null));
    }, [playerId]);

    useEffect(() => {
        if (!open) refresh();
    }, [open, refresh]);

    const today = todayKey();
    const next = (absences ?? []).find(a => a.endDate >= today);
    const awayNow = next ? next.startDate <= today : false;

    return (
        <>
            <Row
                icon={<CalendarOff size={16} />}
                title={t('aw.title')}
                value={next && !awayNow ? formatAbsenceRange(next.startDate, next.endDate) : undefined}
                trailing={awayNow ? <StatusChip tone="accent">{t('aw.now')}</StatusChip> : undefined}
                chevron
                onClick={() => {
                    hapticPatterns.tap();
                    setOpen(true);
                }}
            />
            <AbsencesPage open={open} onClose={() => setOpen(false)} playerId={playerId} />
        </>
    );
}
