'use client';

import { useState, useCallback, useRef, type SetStateAction } from 'react';
import {
    MOCK_PLAYERS,
    MOCK_MATCHES,
    MOCK_TEAMS,
    getMatchesForPlayer,
    type Player,
    type Match,
    type Team,
} from './mockData';
import { API_BASE_URL } from './config';
import { parseDateToTimestamp } from './dateUtils';
import type { RecentMatchesResponse } from './recentMatches';
import { translate } from './i18n';

// =============================================================================
// CONFIGURATION
// =============================================================================

// Toggle this to switch between mock and live backend
// Can be controlled via Settings panel
export const getUseMockData = (): boolean => {
    if (typeof window === 'undefined') return false;
    const stored = localStorage.getItem('useMockData');
    return stored === null ? false : stored === 'true'; // Default to false (Real Data)
};

export const setUseMockData = (value: boolean): void => {
    if (typeof window !== 'undefined') {
        localStorage.setItem('useMockData', String(value));
    }
};

// =============================================================================
// SCRAPER API TYPES
// =============================================================================

export interface ScraperTeam {
    externalId: number;
    name: string;
    leagueId?: number;
    leagueName?: string;
    rank?: number;
    points?: number;
    matchesPlayed?: number;
    wins?: number;
    draws?: number;
    losses?: number;
    goalsFor?: number;
    goalsAgainst?: number;
    goalDifference?: number;
    pointsPerMatch?: number;
    form?: string[];
    colors?: string;
    manager?: string;
    description?: string;
    imageBase64?: string;
}

export interface ScraperTeamStats {
    id: number;
    playerId: number;
    teamId: number;
    number?: number;
    gamesPlayed: number;
    goals: number;
    assists: number;
    fairplayRank?: number;
    createdAt?: string;
    updatedAt?: string;
}

export interface ScraperPlayer {
    externalId: number;
    teamId: number;              // Primary team ID (first team or filtered team)
    name: string;
    number?: number;
    gamesPlayed: number;
    goals: number;
    assists: number;
    fairplayRank?: number;
    teamIds?: number[];          // All team IDs this player belongs to
    teamStats?: ScraperTeamStats[]; // Full stats per team (when not filtering)
}

// =============================================================================
// SCRAPER API FUNCTIONS
// =============================================================================

export async function fetchAllScraperTeams(): Promise<ScraperTeam[]> {
    const res = await fetch(`${API_BASE_URL}/api/lzv/stats`);
    if (!res.ok) throw new Error('Failed to fetch scraper stats');
    return res.json();
}

export async function fetchScraperTeamById(externalId: number): Promise<ScraperTeam | null> {
    const res = await fetch(`${API_BASE_URL}/api/lzv/team/${externalId}`);
    if (!res.ok) return null;
    return res.json();
}

export async function fetchAllScraperPlayers(): Promise<ScraperPlayer[]> {
    const res = await fetch(`${API_BASE_URL}/api/lzv/players`);
    if (!res.ok) throw new Error('Failed to fetch scraper players');
    return res.json();
}

export async function fetchScraperPlayers(teamId: number): Promise<ScraperPlayer[]> {
    const res = await fetch(`${API_BASE_URL}/api/lzv/players?teamId=${teamId}`);
    if (!res.ok) return [];
    return res.json();
}

export async function fetchRecentMatchesData(): Promise<RecentMatchesResponse> {
    const res = await fetch(`${API_BASE_URL}/api/lzv/recent-matches`);
    if (!res.ok) throw new Error('Failed to fetch recent matches');
    return res.json();
}

export async function lookupScraperTeamByName(teamName: string): Promise<{ externalId: number; name: string } | null> {
    const res = await fetch(`${API_BASE_URL}/api/lzv/team-lookup?name=${encodeURIComponent(teamName)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('Failed to look up scraper team');
    return res.json();
}

export async function findScraperTeamByName(teamName: string): Promise<ScraperTeam | null> {
    const lookup = await lookupScraperTeamByName(teamName);
    if (!lookup) return null;
    return fetchScraperTeamById(lookup.externalId);
}

// =============================================================================
// STANDALONE FETCH FUNCTIONS
// =============================================================================

export async function fetchAllPlayersData(): Promise<Player[]> {
    if (getUseMockData()) {
        await new Promise(r => setTimeout(r, 300));
        return [...MOCK_PLAYERS].sort((a, b) => a.name.localeCompare(b.name));
    }
    const res = await fetch(`${API_BASE_URL}/api/Players`);
    if (!res.ok) throw new Error('Failed to fetch players');
    const data = await res.json();
    return data.sort((a: Player, b: Player) => a.name.localeCompare(b.name));
}

export async function fetchPlayerMatchesData(playerId: number): Promise<Match[]> {
    if (getUseMockData()) {
        await new Promise(r => setTimeout(r, 400));
        return getMatchesForPlayer(playerId);
    }
    const res = await fetch(`${API_BASE_URL}/api/Matches?playerId=${playerId}`);
    if (!res.ok) throw new Error('Failed to fetch matches');
    const data = await res.json();
    data.sort((a: Match, b: Match) =>
        parseDateToTimestamp(a.date) - parseDateToTimestamp(b.date)
    );
    return data;
}

// =============================================================================
// DATA HOOKS
// =============================================================================

/**
 * Hook to fetch all players
 */
export function usePlayers() {
    const [players, setPlayers] = useState<Player[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchPlayers = useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            if (getUseMockData()) {
                // Simulate network delay for realism
                await new Promise(r => setTimeout(r, 300));
                setPlayers([...MOCK_PLAYERS].sort((a, b) => a.name.localeCompare(b.name)));
            } else {
                const res = await fetch(`${API_BASE_URL}/api/Players`);
                if (!res.ok) throw new Error('Failed to fetch players');
                const data = await res.json();
                setPlayers(data.sort((a: Player, b: Player) => a.name.localeCompare(b.name)));
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Unknown error');
        } finally {
            setLoading(false);
        }
    }, []);

    return { players, loading, error, fetchPlayers };
}

/**
 * Hook to fetch matches for a player
 */
export function useMatches(playerId: number | null) {
    const [matches, setMatchesState] = useState<Match[]>([]);
    const [loading, setLoading] = useState(true);
    /** Set while the last fetch failed. `matches` keeps whatever was loaded before. */
    const [error, setError] = useState<string | null>(null);
    const [updatedAt, setUpdatedAt] = useState<number | null>(null);
    // Bumped by local edits, so a fetch that started before one can't undo it.
    const editVersion = useRef(0);

    const setMatches = useCallback((update: SetStateAction<Match[]>) => {
        editVersion.current += 1;
        setMatchesState(update);
    }, []);

    /** Resolves to false when the fetch failed. `silent` skips the loading state. */
    const fetchMatches = useCallback(async (options?: { silent?: boolean }): Promise<boolean> => {
        const silent = options?.silent ?? false;

        if (!playerId) {
            setMatchesState([]);
            if (!silent) setLoading(false);
            return true;
        }

        if (!silent) setLoading(true);

        try {
            let version: number;
            let data: Match[];
            do {
                version = editVersion.current;
                data = await fetchPlayerMatchesData(playerId);
            } while (version !== editVersion.current);
            setMatchesState(data);
            setUpdatedAt(Date.now());
            setError(null);
            return true;
        } catch (e) {
            console.warn('Failed to fetch matches:', e);
            setError(e instanceof Error ? e.message : 'Unknown error');
            return false;
        } finally {
            if (!silent) setLoading(false);
        }
    }, [playerId]);

    return { matches, loading, error, updatedAt, fetchMatches, setMatches };
}

/**
 * Hook to fetch all players (for roster display)
 */
export function useAllPlayers() {
    const [players, setPlayers] = useState<Player[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchAllPlayers = useCallback(async () => {
        setLoading(true);
        try {
            if (getUseMockData()) {
                await new Promise(r => setTimeout(r, 200));
                setPlayers(MOCK_PLAYERS);
            } else {
                const res = await fetch(`${API_BASE_URL}/api/Players`);
                if (!res.ok) throw new Error('Failed to fetch players');
                setPlayers(await res.json());
            }
        } catch (e) {
            // Keep the players we had: a failed refresh shouldn't empty the rosters.
            console.warn('Failed to fetch players:', e);
        } finally {
            setLoading(false);
        }
    }, []);

    return { players, loading, fetchAllPlayers };
}

/**
 * Hook to update attendance
 */
export function useUpdateAttendance() {
    const [updating, setUpdating] = useState<string | null>(null);

    const updateAttendance = useCallback(async (
        matchId: number,
        playerId: number,
        status: 'Present' | 'NotPresent' | 'Maybe',
        onSuccess?: () => void
    ) => {
        setUpdating(status);

        try {
            if (getUseMockData()) {
                // Update mock data in memory
                await new Promise(r => setTimeout(r, 300));
                const match = MOCK_MATCHES.find(m => m.id === matchId);
                if (match) {
                    const existingIdx = match.attendances.findIndex(a => a.playerId === playerId);
                    if (existingIdx >= 0) {
                        match.attendances[existingIdx].status = status;
                        // A manual answer is no longer an absence auto-decline.
                        match.attendances[existingIdx].autoAbsenceId = null;
                    } else {
                        match.attendances.push({ playerId, status });
                    }
                }
            } else {
                const res = await fetch(
                    `${API_BASE_URL}/api/Matches/${matchId}/players/${playerId}/attendance?status=${status}`,
                    { method: 'PUT', headers: { 'Content-Type': 'application/json' } }
                );
                if (!res.ok) throw new Error('Failed to update attendance');
            }

            onSuccess?.();
        } catch (e) {
            console.error('Failed to update attendance:', e);
            throw e;
        } finally {
            setUpdating(null);
        }
    }, []);

    return { updating, updateAttendance };
}

/** Mark or unmark a match as forfait (captain tool). */
export async function setMatchForfait(matchId: number, forfait: boolean): Promise<void> {
    if (getUseMockData()) {
        await new Promise(r => setTimeout(r, 200));
        const match = MOCK_MATCHES.find(m => m.id === matchId);
        if (match) match.forfait = forfait;
        return;
    }
    const res = await fetch(`${API_BASE_URL}/api/Matches/${matchId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forfait }),
    });
    if (!res.ok) throw new Error('Failed to update forfait');
}

/**
 * Hook to fetch teams
 */
export function useTeams() {
    const [teams, setTeams] = useState<Team[]>([]);

    const fetchTeams = useCallback(async () => {
        try {
            if (getUseMockData()) {
                await new Promise(r => setTimeout(r, 100));
                setTeams(MOCK_TEAMS);
            } else {
                const res = await fetch(`${API_BASE_URL}/api/Teams`);
                if (!res.ok) throw new Error('Failed to fetch teams');
                setTeams(await res.json());
            }
        } catch {
            setTeams([]);
        }
    }, []);

    return { teams, fetchTeams };
}

// =============================================================================
// PLAYER MANAGEMENT FUNCTIONS (CRUD)
// =============================================================================

/**
 * Create a new player
 */
export async function createPlayer(name: string, teamIds: number[] = []): Promise<Player> {
    if (getUseMockData()) {
        await new Promise(r => setTimeout(r, 300));
        const newPlayer: Player = {
            id: Math.max(...MOCK_PLAYERS.map(p => p.id), 0) + 1,
            name,
            teamIds,
        };
        MOCK_PLAYERS.push(newPlayer);
        return newPlayer;
    }

    const res = await fetch(`${API_BASE_URL}/api/Players`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, teamIds }),
    });

    if (!res.ok) throw new Error('Failed to create player');
    return res.json();
}

/**
 * Update an existing player
 */
export async function updatePlayer(id: number, data: { name: string; teamIds: number[] }): Promise<Player> {
    if (getUseMockData()) {
        await new Promise(r => setTimeout(r, 300));
        const player = MOCK_PLAYERS.find(p => p.id === id);
        if (!player) throw new Error('Player not found');
        player.name = data.name;
        player.teamIds = data.teamIds;
        return player;
    }

    const res = await fetch(`${API_BASE_URL}/api/Players/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });

    if (!res.ok) throw new Error('Failed to update player');
    return res.json();
}

/**
 * Delete a player
 */
export async function deletePlayer(id: number): Promise<void> {
    if (getUseMockData()) {
        await new Promise(r => setTimeout(r, 300));
        const idx = MOCK_PLAYERS.findIndex(p => p.id === id);
        if (idx >= 0) {
            MOCK_PLAYERS.splice(idx, 1);
        }
        return;
    }

    const res = await fetch(`${API_BASE_URL}/api/Players/${id}`, {
        method: 'DELETE',
    });

    if (!res.ok) throw new Error('Failed to delete player');
}

/**
 * Hook for player management (CRUD operations)
 */
export function usePlayerManagement() {
    const [players, setPlayers] = useState<Player[]>([]);
    const [teams, setTeams] = useState<Team[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const refresh = useCallback(async () => {
        setLoading(true);
        try {
            const [playersRes, teamsRes] = await Promise.all([
                getUseMockData()
                    ? Promise.resolve(MOCK_PLAYERS)
                    : fetch(`${API_BASE_URL}/api/Players`).then(r => r.json()),
                getUseMockData()
                    ? Promise.resolve(MOCK_TEAMS)
                    : fetch(`${API_BASE_URL}/api/Teams`).then(r => r.json()),
            ]);
            setPlayers(playersRes.sort((a: Player, b: Player) => a.name.localeCompare(b.name)));
            setTeams(teamsRes);
        } catch (e) {
            console.error('Failed to load player management data:', e);
        } finally {
            setLoading(false);
        }
    }, []);

    const addPlayer = useCallback(async (name: string) => {
        setSaving(true);
        try {
            const newPlayer = await createPlayer(name, []);
            // Optimistic update: add player immediately
            setPlayers(prev => [...prev, newPlayer].sort((a, b) => a.name.localeCompare(b.name)));
        } catch (e) {
            console.error('Failed to add player:', e);
            alert(translate('pl.addFailed'));
        } finally {
            setSaving(false);
        }
    }, []);

    const editPlayer = useCallback(async (id: number, name: string, teamIds: number[]) => {
        setSaving(true);
        // Store previous state for rollback
        const previousPlayers = players;

        try {
            // Optimistic update: update player immediately
            setPlayers(prev => prev.map(p =>
                p.id === id ? { ...p, name, teamIds } : p
            ).sort((a, b) => a.name.localeCompare(b.name)));

            await updatePlayer(id, { name, teamIds });
        } catch (e) {
            console.error('Failed to update player:', e);
            // Rollback on error
            setPlayers(previousPlayers);
            alert(translate('pl.updateFailed'));
        } finally {
            setSaving(false);
        }
    }, [players]);

    const removePlayer = useCallback(async (id: number) => {
        setSaving(true);
        // Store previous state for rollback
        const previousPlayers = players;

        try {
            // Optimistic update: remove player immediately
            setPlayers(prev => prev.filter(p => p.id !== id));

            await deletePlayer(id);
        } catch (e) {
            console.error('Failed to delete player:', e);
            // Rollback on error
            setPlayers(previousPlayers);
            alert(translate('pl.deleteFailed'));
        } finally {
            setSaving(false);
        }
    }, [players]);

    const toggleTeam = useCallback(async (player: Player, teamId: number) => {
        const newTeamIds = player.teamIds.includes(teamId)
            ? player.teamIds.filter(t => t !== teamId)
            : [...player.teamIds, teamId];
        await editPlayer(player.id, player.name, newTeamIds);
    }, [editPlayer]);

    return {
        players,
        teams,
        loading,
        saving,
        refresh,
        addPlayer,
        editPlayer,
        removePlayer,
        toggleTeam,
    };
}
