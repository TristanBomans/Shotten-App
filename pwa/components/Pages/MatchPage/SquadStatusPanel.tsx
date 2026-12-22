'use client';

import { BellRing } from 'lucide-react';
import { hapticPatterns } from '@/lib/haptic';
import { useLanguage } from '@/lib/i18n';
import { squadStatusLabel, type SquadStatus } from '@/lib/squadStatus';

const TONE_COLORS: Record<SquadStatus['tone'], string> = {
    ok: 'var(--ok)',
    warn: 'var(--warn)',
    no: 'var(--no)',
    tbd: 'var(--tbd)',
};

interface SquadStatusPanelProps {
    status: SquadStatus;
    /** Players who usually answer but haven't yet. */
    waitingCount: number;
    onRemind: () => void;
}

/** Can we play? Plus a nudge for whoever hasn't answered. */
export default function SquadStatusPanel({ status, waitingCount, onRemind }: SquadStatusPanelProps) {
    const { t } = useLanguage();
    return (
        <div
            className="panel"
            style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '12px 14px', marginBottom: 'var(--sp-5)' }}
        >
            <div>
                <p style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--fs-sm)', fontWeight: 600 }}>
                    <span
                        aria-hidden
                        style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: TONE_COLORS[status.tone] }}
                    />
                    {status.missing > 0 ? t('enough.shortLong', { count: status.missing }) : squadStatusLabel(t, status)}
                </p>
                <p className="t-caption" style={{ marginTop: 2, paddingLeft: 16 }}>
                    {waitingCount > 0 ? t('enough.waiting', { count: waitingCount }) : t('enough.allAnswered')}
                </p>
            </div>
            {waitingCount > 0 && (
                <button
                    type="button"
                    className="btn btn-quiet press"
                    onClick={() => {
                        hapticPatterns.tap();
                        onRemind();
                    }}
                >
                    <BellRing size={15} aria-hidden />
                    {t('enough.remind')}
                </button>
            )}
        </div>
    );
}
