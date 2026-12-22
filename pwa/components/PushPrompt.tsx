'use client';

import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { hapticPatterns } from '@/lib/haptic';
import { useLanguage } from '@/lib/i18n';
import { enableMatchPush, setNotificationsPref } from '@/lib/pushSettings';
import Sheet from './ui/Sheet';
import { InlineNotice } from './ui/controls';

interface PushPromptProps {
    open: boolean;
    playerId: number;
    onClose: () => void;
}

/** Offers match reminders once, right after the player's first answer. */
export default function PushPrompt({ open, playerId, onClose }: PushPromptProps) {
    const { t } = useLanguage();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleEnable = async () => {
        hapticPatterns.tap();
        setBusy(true);
        setError(null);
        try {
            await enableMatchPush(playerId);
            setNotificationsPref(true);
            hapticPatterns.success();
            onClose();
        } catch (e) {
            hapticPatterns.error();
            setError(e instanceof Error ? e.message : t('push.failed'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Sheet open={open} onClose={onClose} title={t('push.askTitle')} zIndex={10200}>
            <p className="t-body" style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                <BellRing size={18} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 1 }} aria-hidden />
                {t('push.askDesc')}
            </p>
            {error && (
                <div style={{ marginBottom: 12 }}>
                    <InlineNotice tone="error">{error}</InlineNotice>
                </div>
            )}
            <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-quiet press" style={{ flex: 1 }} onClick={onClose}>
                    {t('push.notNow')}
                </button>
                <button className="btn btn-primary press" style={{ flex: 1 }} disabled={busy} onClick={handleEnable}>
                    {t('push.enable')}
                </button>
            </div>
        </Sheet>
    );
}
