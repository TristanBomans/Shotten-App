'use client';

import { Check, HelpCircle, X, Ghost } from 'lucide-react';
import { hapticPatterns } from '@/lib/haptic';
import { RANKS } from '../StatsView';
import FlowPage from '../ui/FlowPage';
import { ListSection } from '../ui/ListSection';
import { useLanguage } from '@/lib/i18n';

interface RulesPageProps {
    open: boolean;
    onClose: () => void;
}

const attendanceEffects = [
    { icon: Check, labelKey: 'att.in', effectKey: 'rl.counts', color: 'var(--ok)' },
    { icon: HelpCircle, labelKey: 'att.maybe', effectKey: 'rl.lowers', color: 'var(--warn)' },
    { icon: X, labelKey: 'att.out', effectKey: 'rl.lowers', color: 'var(--no)' },
    { icon: Ghost, labelKey: 'att.none', effectKey: 'rl.lowers', color: 'var(--tbd)' },
];

export default function RulesPage({ open, onClose }: RulesPageProps) {
    const { t } = useLanguage();
    return (
        <FlowPage
            open={open}
            title={t('rl.title')}
            onBack={() => {
                hapticPatterns.tap();
                onClose();
            }}
        >
            <p className="t-body" style={{ marginBottom: 16, padding: '0 4px' }}>
                {t('rl.body')}
            </p>

            <ListSection label={t('st.attendance')}>
                {attendanceEffects.map(({ icon: Icon, labelKey, effectKey, color }) => (
                    <div key={labelKey} className="row row-static" style={{ minHeight: 46 }}>
                        <span
                            className="flex-center"
                            style={{
                                width: 28,
                                height: 28,
                                borderRadius: 8,
                                background: 'var(--bg-subtle)',
                                color,
                                flexShrink: 0,
                            }}
                            aria-hidden
                        >
                            <Icon size={14} strokeWidth={2.5} />
                        </span>
                        <span style={{ flex: 1, fontSize: 'var(--fs-sm)', fontWeight: 500 }}>{t(labelKey)}</span>
                        <span style={{ fontSize: 'var(--fs-2xs)', fontWeight: 600, color }}>{t(effectKey)}</span>
                    </div>
                ))}
            </ListSection>

            <ListSection label={t('rl.ranks')}>
                {RANKS.map((rank, index) => (
                    <div key={rank.name} className="row row-static" style={{ minHeight: 46 }}>
                        <span
                            className="flex-center"
                            style={{
                                width: 28,
                                height: 28,
                                borderRadius: 8,
                                background: rank.bg,
                                color: rank.color,
                                flexShrink: 0,
                            }}
                            aria-hidden
                        >
                            <rank.icon size={14} />
                        </span>
                        <span style={{ flex: 1, fontSize: 'var(--fs-sm)', fontWeight: 600, color: rank.color }}>
                            {rank.name}
                        </span>
                        <span className="t-num" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--text-2)' }}>
                            {index === RANKS.length - 1 ? '< 25%' : `${rank.minPct}%+`}
                        </span>
                    </div>
                ))}
            </ListSection>
        </FlowPage>
    );
}
