'use client';

import { useState, useEffect, useRef } from 'react';
import { Check, Trash2, UserPlus } from 'lucide-react';
import { usePlayerManagement } from '@/lib/useData';
import { hapticPatterns } from '@/lib/haptic';
import type { Player } from '@/lib/mockData';
import FlowPage from '../ui/FlowPage';
import LzvLinksSection from './LzvLinksSection';
import { useLanguage } from '@/lib/i18n';
import ConfirmDialog from '../ui/ConfirmDialog';

interface PlayerManagementPageProps {
    isOpen: boolean;
    onClose: () => void;
}

function teamInitials(name: string) {
    const initials = name
        .split(/\s+/)
        .filter(Boolean)
        .map(word => word[0] ?? '')
        .join('')
        .toUpperCase();
    return initials.slice(0, 4) || 'Team';
}

export default function PlayerManagementPage({ isOpen, onClose }: PlayerManagementPageProps) {
    const {
        players,
        teams,
        loading,
        saving,
        refresh,
        addPlayer,
        removePlayer,
        toggleTeam,
        editPlayer,
    } = usePlayerManagement();

    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingName, setEditingName] = useState('');
    const [newPlayerName, setNewPlayerName] = useState('');
    const [isAddingNew, setIsAddingNew] = useState(false);
    const [playerToDelete, setPlayerToDelete] = useState<Player | null>(null);
    const { t } = useLanguage();
    const inputRef = useRef<HTMLInputElement>(null);
    const newInputRef = useRef<HTMLInputElement>(null);

    // Reset state when closing (adjusted during render)
    const [wasOpen, setWasOpen] = useState(isOpen);
    if (isOpen !== wasOpen) {
        setWasOpen(isOpen);
        if (!isOpen) {
            setEditingId(null);
            setIsAddingNew(false);
            setPlayerToDelete(null);
        }
    }

    useEffect(() => {
        if (isOpen) refresh();
    }, [isOpen, refresh]);

    useEffect(() => {
        if (editingId !== null && inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
    }, [editingId]);

    useEffect(() => {
        if (isAddingNew && newInputRef.current) {
            newInputRef.current.focus();
        }
    }, [isAddingNew]);

    const handleStartEdit = (player: Player) => {
        hapticPatterns.tap();
        setEditingId(player.id);
        setEditingName(player.name);
    };

    const handleSaveEdit = async (player: Player) => {
        if (editingName.trim() && editingName.trim() !== player.name) {
            await editPlayer(player.id, editingName.trim(), player.teamIds);
            hapticPatterns.success();
        }
        setEditingId(null);
        setEditingName('');
    };

    const handleToggleTeam = async (player: Player, teamId: number) => {
        hapticPatterns.toggle();
        await toggleTeam(player, teamId);
    };

    const handleAddNew = async () => {
        if (newPlayerName.trim()) {
            await addPlayer(newPlayerName.trim());
            hapticPatterns.success();
            setNewPlayerName('');
            setIsAddingNew(false);
        }
    };

    const handleDelete = async () => {
        if (!playerToDelete) return;
        hapticPatterns.error();
        setPlayerToDelete(null);
        await removePlayer(playerToDelete.id);
    };

    const gridTemplate = `minmax(0, 1fr) ${teams.map(() => '40px').join(' ')} 40px`;
    const teamSubtitle = teams.length === 1
        ? t('pl.subtitleOne', { team: teams[0].name })
        : t('pl.subtitle');

    return (
        <FlowPage
            open={isOpen}
            title={t('set.managePlayers')}
            subtitle={teamSubtitle}
            onBack={onClose}
        >
            {loading ? (
                <div className="flex-center" style={{ padding: 48 }}>
                    <div className="spinner" />
                </div>
            ) : (
                <div className="list-section">
                    {/* Table header */}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: gridTemplate,
                            gap: 8,
                            padding: '10px 14px 9px',
                            fontSize: '0.6rem',
                            fontWeight: 600,
                            color: 'var(--text-3)',
                        }}
                    >
                        <div>{t('pl.name')}</div>
                        {teams.map(team => (
                            <div
                                key={team.id}
                                title={team.name}
                                style={{ textAlign: 'center' }}
                            >
                                {teams.length === 1 ? t('pl.team') : teamInitials(team.name)}
                            </div>
                        ))}
                        <div />
                    </div>

                    {/* Player rows */}
                    {players.map(player => (
                        <div
                            key={player.id}
                            className="row row-static"
                            style={{
                                display: 'grid',
                                gridTemplateColumns: gridTemplate,
                                gap: 8,
                                alignItems: 'center',
                                minHeight: 56,
                            }}
                        >
                            {/* Name cell */}
                            {editingId === player.id ? (
                                <input
                                    ref={inputRef}
                                    type="text"
                                    className="field"
                                    value={editingName}
                                    onChange={(e) => setEditingName(e.target.value)}
                                    onBlur={() => handleSaveEdit(player)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveEdit(player);
                                        if (e.key === 'Escape') {
                                            setEditingId(null);
                                            setEditingName('');
                                        }
                                    }}
                                    style={{ minHeight: 38 }}
                                />
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => handleStartEdit(player)}
                                    style={{
                                        display: 'block',
                                        width: '100%',
                                        minWidth: 0,
                                        textAlign: 'left',
                                        fontSize: 'var(--fs-sm)',
                                        fontWeight: 600,
                                        color: 'var(--text-1)',
                                        background: 'transparent',
                                        border: 'none',
                                        padding: '8px 0',
                                        cursor: 'pointer',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {player.name}
                                </button>
                            )}

                            {/* Team toggle cells */}
                            {teams.map(team => {
                                const isInTeam = player.teamIds.includes(team.id);
                                return (
                                    <button
                                        key={team.id}
                                        className="press"
                                        onClick={() => handleToggleTeam(player, team.id)}
                                        disabled={saving}
                                        aria-label={t('pl.inTeam', { name: player.name, team: team.name })}
                                        aria-pressed={isInTeam}
                                        style={{
                                            width: 40,
                                            height: 40,
                                            borderRadius: 'var(--r-sm)',
                                            border: `1px solid ${isInTeam ? 'rgb(var(--ok-rgb) / 0.3)' : 'var(--border-hairline)'}`,
                                            background: isInTeam ? 'rgb(var(--ok-rgb) / 0.13)' : 'var(--bg-subtle)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            cursor: saving ? 'wait' : 'pointer',
                                            margin: '0 auto',
                                        }}
                                    >
                                        {isInTeam && <Check size={17} style={{ color: 'var(--ok)' }} />}
                                    </button>
                                );
                            })}

                            {/* Delete button */}
                            <button
                                className="press"
                                onClick={() => {
                                    hapticPatterns.tap();
                                    setPlayerToDelete(player);
                                }}
                                aria-label={t('pl.delete', { name: player.name })}
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 'var(--r-sm)',
                                    border: '1px solid rgb(var(--no-rgb) / 0.2)',
                                    background: 'rgb(var(--no-rgb) / 0.1)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    color: 'var(--no)',
                                }}
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                    ))}

                    {/* Add new player row */}
                    <div
                        className="row row-static"
                        style={{
                            display: 'grid',
                            gridTemplateColumns: gridTemplate,
                            gap: 8,
                            alignItems: 'center',
                            minHeight: 56,
                        }}
                    >
                        {isAddingNew ? (
                            <input
                                ref={newInputRef}
                                type="text"
                                className="field"
                                placeholder={t('pl.placeholder')}
                                value={newPlayerName}
                                onChange={(e) => setNewPlayerName(e.target.value)}
                                onBlur={() => {
                                    if (!newPlayerName.trim()) setIsAddingNew(false);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleAddNew();
                                    if (e.key === 'Escape') {
                                        setIsAddingNew(false);
                                        setNewPlayerName('');
                                    }
                                }}
                                style={{ minHeight: 38 }}
                            />
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    hapticPatterns.tap();
                                    setIsAddingNew(true);
                                }}
                                style={{
                                    display: 'flex',
                                    width: '100%',
                                    minWidth: 0,
                                    alignItems: 'center',
                                    gap: 8,
                                    textAlign: 'left',
                                    background: 'transparent',
                                    border: 'none',
                                    padding: '8px 0',
                                    cursor: 'pointer',
                                    color: 'var(--accent)',
                                    fontSize: 'var(--fs-sm)',
                                    fontWeight: 600,
                                }}
                            >
                                <UserPlus size={16} />
                                {t('pl.add')}
                            </button>
                        )}

                        {/* Empty cells for alignment */}
                        {teams.map(team => (
                            <div key={team.id} />
                        ))}

                        {isAddingNew && newPlayerName.trim() ? (
                            <button
                                className="press"
                                onClick={handleAddNew}
                                aria-label={t('pl.saveNew')}
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 'var(--r-sm)',
                                    border: 'none',
                                    background: 'var(--ok)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    color: '#000',
                                }}
                            >
                                <Check size={16} />
                            </button>
                        ) : (
                            <div />
                        )}
                    </div>
                </div>
            )}

            {!loading && isOpen && <LzvLinksSection players={players} />}
            <ConfirmDialog
                open={isOpen && playerToDelete !== null}
                title={t('pl.deleteTitle', { name: playerToDelete?.name ?? '' })}
                body={t('pl.deleteBody', { name: playerToDelete?.name ?? '' })}
                confirmLabel={t('c.delete')}
                onConfirm={() => void handleDelete()}
                onCancel={() => setPlayerToDelete(null)}
            />
        </FlowPage>
    );
}
