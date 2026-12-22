'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, WifiOff } from 'lucide-react';
import { hapticPatterns } from '@/lib/haptic';
import { formatMatchDate, formatTimeSafe } from '@/lib/dateUtils';
import { useLanguage } from '@/lib/i18n';

interface StaleNoticeProps {
    visible: boolean;
    /** When the data on screen was last fetched. */
    updatedAt: number | null;
    busy: boolean;
    onRetry: () => void;
}

/** Small pill shown when a refresh failed but older data is still on screen. Tap to retry. */
export default function StaleNotice({ visible, updatedAt, busy, onRetry }: StaleNoticeProps) {
    const { t } = useLanguage();
    const date = updatedAt === null ? null : new Date(updatedAt);
    const isToday = date?.toDateString() === new Date().toDateString();
    const time = date ? (isToday ? formatTimeSafe(date) : `${formatMatchDate(date)} ${formatTimeSafe(date)}`) : '';

    return (
        <AnimatePresence>
            {visible && (
                <motion.button
                    type="button"
                    className="update-notice press"
                    initial={{ opacity: 0, y: -8, x: '-50%' }}
                    animate={{ opacity: 1, y: 0, x: '-50%' }}
                    exit={{ opacity: 0, y: -8, x: '-50%', transition: { duration: 0.2 } }}
                    disabled={busy}
                    aria-label={`${t('net.stale', { time })}. ${t('net.retry')}`}
                    onClick={() => {
                        hapticPatterns.tap();
                        onRetry();
                    }}
                >
                    <WifiOff size={13} style={{ color: 'var(--warn)' }} aria-hidden />
                    <span role="status">{t('net.stale', { time })}</span>
                    <RefreshCw size={13} className={busy ? 'animate-spin' : undefined} aria-hidden />
                </motion.button>
            )}
        </AnimatePresence>
    );
}
