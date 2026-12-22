'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { hapticPatterns } from '@/lib/haptic';
import { useBackClose } from '@/lib/navHistory';
import { useLanguage } from '@/lib/i18n';

interface ConfirmDialogProps {
    open: boolean;
    title: string;
    body: string;
    confirmLabel: string;
    onConfirm: () => void;
    onCancel: () => void;
    /** Stack above this z-index (e.g. the page that opened it). */
    zIndex?: number;
}

/** Asks before something destructive. Backdrop, Cancel and back all dismiss. */
export default function ConfirmDialog({ open, title, body, confirmLabel, onConfirm, onCancel, zIndex = 10200 }: ConfirmDialogProps) {
    const { t } = useLanguage();
    useBackClose(open, onCancel);
    if (typeof document === 'undefined') return null;

    const cancel = () => {
        hapticPatterns.tap();
        onCancel();
    };

    return createPortal(
        <AnimatePresence>
            {open && (
                <>
                    <motion.div
                        className="backdrop"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        style={{ zIndex }}
                        onClick={cancel}
                    />
                    <motion.div
                        className="dialog"
                        role="alertdialog"
                        aria-modal="true"
                        aria-label={title}
                        // The dialog is centred in CSS; keep that offset while framer drives transform.
                        initial={{ opacity: 0, scale: 0.96, x: '-50%', y: '-50%' }}
                        animate={{ opacity: 1, scale: 1, x: '-50%', y: '-50%' }}
                        exit={{ opacity: 0, scale: 0.96, x: '-50%', y: '-50%' }}
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        style={{ zIndex: zIndex + 1 }}
                    >
                        <h2 style={{ fontSize: 'var(--fs-base)', fontWeight: 600, marginBottom: 6 }}>{title}</h2>
                        <p className="t-body" style={{ marginBottom: 18 }}>{body}</p>
                        <div style={{ display: 'flex', gap: 10 }}>
                            <button className="btn btn-quiet press" style={{ flex: 1 }} onClick={cancel} autoFocus>
                                {t('c.cancel')}
                            </button>
                            <button className="btn btn-danger press" style={{ flex: 1 }} onClick={onConfirm}>
                                {confirmLabel}
                            </button>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>,
        document.body
    );
}
