'use client';

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { pageExit } from '@/lib/motion';
import { ChevronLeft, X } from 'lucide-react';
import { pageZIndex, useBackClose, useNavLevel } from '@/lib/navHistory';
import { useLanguage } from '@/lib/i18n';

interface FlowPageProps {
    open: boolean;
    title: string;
    subtitle?: string;
    onBack: () => void;
    /** Extra close action (e.g. close a multi-step flow entirely). */
    onClose?: () => void;
    headerActions?: ReactNode;
    /** Disable the default body scroller when the flow manages its own scrolling. */
    unpadded?: boolean;
    /**
     * Give the page its own history entry so system back closes it. For pages
     * opened from local state; stack pages are already in the URL.
     */
    backClose?: boolean;
    /** Extra header row under the title bar, e.g. segmented tabs. */
    headerExtra?: ReactNode;
    children: ReactNode;
}

/**
 * Full-screen flow surface: slides in from the right with a compact
 * safe-area-aware header (back chevron, title, optional actions).
 */
export default function FlowPage({
    open,
    title,
    subtitle,
    onBack,
    onClose,
    headerActions,
    unpadded = false,
    backClose = false,
    headerExtra,
    children,
}: FlowPageProps) {
    const { t } = useLanguage();
    const level = useNavLevel();
    useBackClose(open && backClose, onBack);
    useEffect(() => {
        if (!open) return;
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onBack();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [open, onBack]);

    if (typeof document === 'undefined') return null;

    return createPortal(
        <AnimatePresence>
            {open && (
                <motion.div
                    className="flow-page"
                    style={{ zIndex: pageZIndex(level) }}
                    role="dialog"
                    aria-modal="true"
                    aria-label={title}
                    initial={{ x: '100%' }}
                    animate={{ x: 0 }}
                    exit={pageExit}
                    transition={{ type: 'spring', stiffness: 400, damping: 40 }}
                >
                    <div className="flow-header">
                        <div className="flow-header-inner">
                            <button className="icon-action press" onClick={onBack} aria-label={t('c.back')}>
                                <ChevronLeft size={18} />
                            </button>
                            <div style={{ minWidth: 0, flex: 1 }}>
                                <h2
                                    style={{
                                        fontSize: 'var(--fs-base)',
                                        fontWeight: 600,
                                        letterSpacing: '-0.01em',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                    }}
                                >
                                    {title}
                                </h2>
                                {subtitle && (
                                    <p
                                        className="t-caption"
                                        style={{
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            marginTop: -1,
                                        }}
                                    >
                                        {subtitle}
                                    </p>
                                )}
                            </div>
                            {headerActions}
                            {onClose && (
                                <button className="icon-action press" onClick={onClose} aria-label={t('c.close')}>
                                    <X size={16} />
                                </button>
                            )}
                        </div>
                        {headerExtra && <div className="flow-header-tabs">{headerExtra}</div>}
                    </div>
                    {unpadded ? (
                        children
                    ) : (
                        <div className="flow-body scrollbar-hide">
                            <div className="flow-body-inner">{children}</div>
                        </div>
                    )}
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}
