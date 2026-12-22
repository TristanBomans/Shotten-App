'use client';

import React from 'react';
import type { StatusGroup } from '../../MatchBoard/types';
import { Avatar } from '../../ui/controls';
import AwayChip from '../../Absences/AwayChip';
import { useLanguage } from '@/lib/i18n';
import { hapticPatterns } from '@/lib/haptic';

interface SquadViewProps {
    statusGroups: StatusGroup[];
    currentPlayerId: number;
    /** Opens a player's stats page; rows stay static without it. */
    onOpenPlayer?: (playerId: number) => void;
}

export default function SquadView({ statusGroups, currentPlayerId, onOpenPlayer }: SquadViewProps) {
    const { t } = useLanguage();
    const hasAny = statusGroups.some(group => group.players.length > 0);

    if (!hasAny) {
        return (
            <p className="t-caption" style={{ textAlign: 'center', padding: '32px 0' }}>
                {t('mp.noSquad')}
            </p>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
            {statusGroups.map(({ title, hint, action, players, color }) => (
                players.length > 0 && (
                    <section key={title} style={{ marginBottom: 'var(--sp-5)' }}>
                        <div className="section-label">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                <span
                                    aria-hidden
                                    style={{ width: 6, height: 6, borderRadius: '50%', background: color }}
                                />
                                {title}
                                {hint && <span style={{ fontWeight: 400, color: 'var(--text-3)' }}>· {hint}</span>}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                                {action && (
                                    <button
                                        type="button"
                                        className="press"
                                        onClick={() => {
                                            hapticPatterns.tap();
                                            action.onSelect();
                                        }}
                                        // Padding makes a comfortable tap area without moving the label.
                                        style={{
                                            padding: '12px 8px',
                                            margin: '-12px -8px',
                                            border: 'none',
                                            background: 'none',
                                            color: 'var(--accent)',
                                            fontSize: 'var(--fs-xs)',
                                            fontWeight: 500,
                                        }}
                                    >
                                        {action.label}
                                    </button>
                                )}
                                <span className="t-num">{players.length}</span>
                            </span>
                        </div>
                        <div className="list-section">
                            {players.map((player) => {
                                const isMe = player.id === currentPlayerId;
                                return (
                                    <div
                                        key={player.id}
                                        className={onOpenPlayer ? 'row' : 'row row-static'}
                                        {...(onOpenPlayer && {
                                            role: 'button',
                                            tabIndex: 0,
                                            onClick: () => onOpenPlayer(player.id),
                                            onKeyDown: (e: React.KeyboardEvent) => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    onOpenPlayer(player.id);
                                                }
                                            },
                                        })}
                                        style={{
                                            minHeight: 40,
                                            background: isMe ? 'var(--bg-subtle)' : undefined,
                                        }}
                                    >
                                        <span style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
                                            <Avatar name={player.name} size="xs" highlight={isMe} />
                                            <span
                                                aria-hidden
                                                style={{
                                                    position: 'absolute',
                                                    bottom: -2,
                                                    right: -2,
                                                    width: 8,
                                                    height: 8,
                                                    borderRadius: '50%',
                                                    background: color,
                                                    border: '2px solid var(--bg-panel)',
                                                }}
                                            />
                                        </span>
                                        <span
                                            style={{
                                                fontSize: 'var(--fs-sm)',
                                                fontWeight: isMe ? 600 : 500,
                                                minWidth: 0,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {player.name}
                                            {isMe && (
                                                <span style={{ marginLeft: 6, fontSize: 'var(--fs-3xs)', color: 'var(--text-3)' }}>
                                                    ({t('att.you')})
                                                </span>
                                            )}
                                        </span>
                                        {player.away && (
                                            <span style={{ marginLeft: 'auto', flexShrink: 0 }}>
                                                <AwayChip subtle />
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )
            ))}
        </div>
    );
}

export const SquadViewMemo = React.memo(SquadView);
