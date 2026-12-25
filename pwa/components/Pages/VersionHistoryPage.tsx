'use client';

import VersionHistoryContent from '@/components/VersionHistoryContent';
import { useWhatsNew } from '@/lib/whatsNew';
import { useLanguage } from '@/lib/i18n';
import FlowPage from '../ui/FlowPage';

interface VersionHistoryPageProps {
    open: boolean;
    onClose: () => void;
}

export default function VersionHistoryPage({ open, onClose }: VersionHistoryPageProps) {
    const { t } = useLanguage();
    const { build } = useWhatsNew();

    return (
        <FlowPage
            open={open}
            title={t('set.versionHistory')}
            subtitle={build !== null ? t('vh.version', { build }) : undefined}
            onBack={onClose}
        >
            <VersionHistoryContent />
        </FlowPage>
    );
}
