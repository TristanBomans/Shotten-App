import type { LucideIcon } from 'lucide-react';

export interface RosterPlayer {
    id: number;
    name: string;
    status: string;
    teamIds?: number[];
    /** "NotPresent" filled in by an absence period. */
    away?: boolean;
    /** Never answered any match this season (and not this one). */
    inactive?: boolean;
}

export interface StatusGroup {
    title: string;
    icon: LucideIcon;
    /** Explains the group, under its title. */
    hint?: string;
    /** Small text button next to the title. */
    action?: { label: string; onSelect: () => void };
    players: RosterPlayer[];
    color: string;
}

export type AttendanceStatus = 'Present' | 'NotPresent' | 'Maybe';
