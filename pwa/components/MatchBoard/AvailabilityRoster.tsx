'use client';

import { useLanguage } from '@/lib/i18n';

interface RosterEntry {
    id: number;
    name: string;
}

interface AvailabilityRosterProps {
    present: RosterEntry[];
    maybe: RosterEntry[];
    notPresent: RosterEntry[];
    unknown: RosterEntry[];
    /** Players who never answered this season; only counted, not listed. */
    inactiveCount: number;
    currentPlayerId: number;
}

const groups = [
    { key: 'present', labelKey: 'att.in', color: 'var(--ok)' },
    { key: 'maybe', labelKey: 'att.maybe', color: 'var(--warn)' },
    { key: 'notPresent', labelKey: 'att.out', color: 'var(--no)' },
    { key: 'unknown', labelKey: 'att.none', color: 'var(--tbd)' },
] as const;

/**
 * Dense per-category roster: a fixed-width status column, wrapped names and a
 * right-aligned count. The current player reads as "you" and is highlighted.
 */
export default function AvailabilityRoster({
    present,
    maybe,
    notPresent,
    unknown,
    inactiveCount,
    currentPlayerId,
}: AvailabilityRosterProps) {
    const { t } = useLanguage();
    const data = { present, maybe, notPresent, unknown };
    const total = present.length + maybe.length + notPresent.length + unknown.length;

    if (total === 0) {
        return (
            <p style={{ fontSize: 'var(--fs-2xs)', color: 'var(--text-3)', padding: '2px 0' }}>
                {t('att.nobody')}
            </p>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {groups.map(({ key, labelKey, color }) => {
                const players = data[key];
                const more = key === 'unknown' ? inactiveCount : 0;
                if (players.length === 0 && more === 0) return null;
                return (
                    <div key={key} style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                        <span
                            style={{
                                fontSize: 'var(--fs-3xs)',
                                fontWeight: 500,
                                color,
                                width: 54,
                                lineHeight: 1.25,
                                flexShrink: 0,
                            }}
                        >
                            {t(labelKey)}
                        </span>
                        <span
                            style={{
                                flex: 1,
                                minWidth: 0,
                                fontSize: 'var(--fs-2xs)',
                                lineHeight: 1.5,
                                color: 'var(--text-2)',
                            }}
                        >
                            {players.map((player, i) => {
                                const isMe = player.id === currentPlayerId;
                                return (
                                    <span key={player.id}>
                                        <span
                                            style={
                                                isMe
                                                    ? {
                                                        color: 'var(--text-1)',
                                                        fontWeight: 600,
                                                        borderBottom: `1.5px solid ${color}`,
                                                    }
                                                    : undefined
                                            }
                                        >
                                            {isMe ? t('att.you') : player.name}
                                        </span>
                                        {i < players.length - 1 && (
                                            <span style={{ color: 'var(--text-3)', opacity: 0.6 }}>{' · '}</span>
                                        )}
                                    </span>
                                );
                            })}
                            {more > 0 && (
                                <span style={{ color: 'var(--text-3)' }}>
                                    {players.length > 0 && ' '}
                                    {t('att.inactiveMore', { count: more })}
                                </span>
                            )}
                        </span>
                        <span
                            className="t-num"
                            style={{
                                fontSize: 'var(--fs-2xs)',
                                fontWeight: 500,
                                color: 'var(--text-3)',
                                flexShrink: 0,
                                minWidth: 16,
                                textAlign: 'right',
                            }}
                        >
                            {players.length}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}
