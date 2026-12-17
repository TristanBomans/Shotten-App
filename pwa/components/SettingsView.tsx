'use client';

import { useState, useEffect, useLayoutEffect, type CSSProperties } from 'react';
import { Check, LogOut, Database, Wifi, WifiOff, Bell, Smartphone, RefreshCw, Users, UserCog, Trophy, Palette, Flag, User, History, Type, ALargeSmall } from 'lucide-react';
import { getUseMockData, setUseMockData, fetchAllScraperTeams } from '@/lib/useData';
import { disableMatchPush, enableMatchPush } from '@/lib/pushSettings';
import { isWebPushSupported } from '@/lib/webPushClient';
import { hapticPatterns } from '@/lib/haptic';
import { formatRelativeTime, useWhatsNew } from '@/lib/whatsNew';
import PlayerManagementPage from './Pages/PlayerManagementPage';
import VersionHistoryPage from './Pages/VersionHistoryPage';
import HiddenAdminPage from './Pages/HiddenAdminPage';
import RespondAsPlayerPage from './Pages/RespondAsPlayerPage';
import ForfaitMatchesPage from './Pages/ForfaitMatchesPage';
import AbsencesSettingsSection from './Absences/AbsencesSettingsSection';
import { INCLUDE_FORFAIT_EVENT, INCLUDE_FORFAIT_STORAGE_KEY } from './StatsView';
import { ListSection, Row } from './ui/ListSection';
import { Switch } from './ui/controls';
import Sheet from './ui/Sheet';
import { useNav } from '@/lib/navContext';
import type { NavEntry, PageKind } from '@/lib/navStack';
import {
    applyAppearancePreferences,
    clampTextSizeStep,
    COMPACT_SCREEN_QUERY,
    getTextSizeScale,
    DM_SANS_VARIABLE_STORAGE_KEY,
    readAppearancePreferences,
    TEXT_SIZE_MAX,
    TEXT_SIZE_MIN,
    TEXT_SIZE_BASE_PX,
    TEXT_SIZE_COMPACT_BASE_PX,
    TEXT_SIZE_STORAGE_KEY,
} from '@/lib/appearance';

interface SettingsViewProps {
    onLogout: () => void;
    playerId: number;
    playerName?: string;
    onPlayerManagementOpenChange?: (isOpen: boolean) => void;
    isHiddenAdminUnlocked?: boolean;
}

/** Settings-owned pages: open when anywhere in the stack (legacy `respond` without a match id only). */
const isOpenIn = (stack: NavEntry[], kind: PageKind) =>
    stack.some((entry) => entry.kind === kind && (kind !== 'respond' || !entry.id));

function getVersionSubtitle({ build, latestDate, unseenCount }: ReturnType<typeof useWhatsNew>) {
    if (build === null || !latestDate) return 'View changelog and updates';
    const updated = `Updated ${formatRelativeTime(latestDate).toLowerCase()}`;
    if (unseenCount > 0) {
        return `${updated} · ${unseenCount} new ${unseenCount === 1 ? 'release' : 'releases'}`;
    }
    return `Version ${build} · ${updated}`;
}

const themeLabels: Record<string, string> = {
    oled: 'OLED Black',
    white: 'White',
};

/** Missing or legacy ('original') theme preferences resolve to 'oled'. */
function resolveTheme(savedTheme: string | null): string {
    return !savedTheme || savedTheme === 'original' ? 'oled' : savedTheme;
}

function readBoolPref(key: string, fallback: boolean): boolean {
    if (typeof window === 'undefined') return fallback;
    const stored = localStorage.getItem(key);
    return stored === null ? fallback : stored === 'true';
}

export default function SettingsView({
    onLogout,
    playerId,
    playerName,
    onPlayerManagementOpenChange,
    isHiddenAdminUnlocked = false,
}: SettingsViewProps) {
    const { stack, push, pop } = useNav();
    const isPlayerManagementOpen = isOpenIn(stack, 'players');
    const isVersionOpen = isOpenIn(stack, 'version');
    const isHiddenAdminOpen = isOpenIn(stack, 'admin');
    const isRespondAsPlayerOpen = isOpenIn(stack, 'respond');
    const isForfaitOpen = isOpenIn(stack, 'forfait');
    // Read once on mount. Safe for hydration: SettingsView only renders under
    // Dashboard, which app/page.tsx shows after its client-only loading gate.
    const isClient = typeof window !== 'undefined';
    const [useMock, setUseMock] = useState(() => (isClient ? getUseMockData() : true));
    const [isLocalhost] = useState(() =>
        isClient &&
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    );
    const [notificationsEnabled, setNotificationsEnabled] = useState(() =>
        isClient && localStorage.getItem('notificationsEnabled') === 'true'
    );
    const [notificationsBusy, setNotificationsBusy] = useState(false);
    const [notificationsMessage, setNotificationsMessage] = useState<string | null>(null);
    const [pushSupported] = useState(() => (isClient ? isWebPushSupported() : true));
    const [hapticFeedback, setHapticFeedback] = useState(() =>
        !isClient || localStorage.getItem('hapticFeedback') !== 'false'
    );
    const [showFullNames, setShowFullNames] = useState(() => readBoolPref('showFullNames', true));
    const [showPastMatches, setShowPastMatches] = useState(() => readBoolPref('showPastMatches', true));
    const [includeForfait, setIncludeForfait] = useState(() =>
        isClient && localStorage.getItem(INCLUDE_FORFAIT_STORAGE_KEY) === 'true'
    );
    const [defaultLeague, setDefaultLeague] = useState<string>(() =>
        (isClient && localStorage.getItem('defaultLeague')) || ''
    );
    const [leagues, setLeagues] = useState<string[]>([]);
    const [showLeagueSelector, setShowLeagueSelector] = useState(false);
    const [theme, setTheme] = useState<string>(() => (isClient ? resolveTheme(localStorage.getItem('theme')) : 'oled'));
    const [appearance, setAppearance] = useState(() => readAppearancePreferences());
    const [showThemeSelector, setShowThemeSelector] = useState(false);
    const whatsNew = useWhatsNew();

    useEffect(() => {
        // Migrate a missing or legacy theme preference to the resolved one.
        const savedTheme = localStorage.getItem('theme');
        const resolvedTheme = resolveTheme(savedTheme);
        if (resolvedTheme !== savedTheme) {
            localStorage.setItem('theme', resolvedTheme);
            document.documentElement.setAttribute('data-theme', resolvedTheme);
        }

        // Fetch leagues for the selector (only leagues where our team plays)
        const loadLeagues = async () => {
            try {
                const teams = await fetchAllScraperTeams();
                const ourTeams = teams.filter(t => t.name.toLowerCase().includes('wille ma ni'));
                const ourLeagues = Array.from(new Set(ourTeams.map(t => t.leagueName).filter(Boolean))) as string[];
                const targetLeagues = ourLeagues.length > 0 ? ourLeagues.sort() : [];
                setLeagues(targetLeagues);
            } catch {
                console.warn('Failed to load leagues for settings');
            }
        };
        loadLeagues();
    }, []);

    useEffect(() => {
        onPlayerManagementOpenChange?.(isPlayerManagementOpen);
    }, [isPlayerManagementOpen, onPlayerManagementOpenChange]);

    const [compactScreen, setCompactScreen] = useState(
        () => isClient && window.matchMedia(COMPACT_SCREEN_QUERY).matches
    );

    useEffect(() => {
        const query = window.matchMedia(COMPACT_SCREEN_QUERY);
        const update = () => setCompactScreen(query.matches);
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);

    useLayoutEffect(() => {
        applyAppearancePreferences(appearance);
    }, [appearance, compactScreen]);

    const handleToggleMock = () => {
        hapticPatterns.toggle();
        const newValue = !useMock;
        setUseMock(newValue);
        setUseMockData(newValue);
    };

    const handleToggleNotifications = async () => {
        if (notificationsBusy) return;
        hapticPatterns.toggle();
        setNotificationsBusy(true);
        setNotificationsMessage(null);
        try {
            if (!notificationsEnabled) {
                const result = await enableMatchPush(playerId);
                setNotificationsEnabled(true);
                localStorage.setItem('notificationsEnabled', 'true');
                setNotificationsMessage(result.message);
            } else {
                const result = await disableMatchPush();
                setNotificationsEnabled(false);
                localStorage.setItem('notificationsEnabled', 'false');
                setNotificationsMessage(result.message);
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Could not update notifications.';
            setNotificationsMessage(message);
        } finally {
            setNotificationsBusy(false);
        }
    };

    const handleToggleHaptic = () => {
        const newValue = !hapticFeedback;
        setHapticFeedback(newValue);
        localStorage.setItem('hapticFeedback', newValue.toString());
        // Trigger test haptic using our utility
        if (newValue) {
            hapticPatterns.toggle();
        }
    };

    const handleToggleFullNames = () => {
        hapticPatterns.toggle();
        const newValue = !showFullNames;
        setShowFullNames(newValue);
        localStorage.setItem('showFullNames', newValue.toString());

        // Dispatch custom event to notify other components
        window.dispatchEvent(new CustomEvent('showFullNamesChanged', { detail: newValue }));
    };

    const handleTogglePastMatches = () => {
        hapticPatterns.toggle();
        const newValue = !showPastMatches;
        setShowPastMatches(newValue);
        localStorage.setItem('showPastMatches', newValue.toString());
        window.dispatchEvent(new CustomEvent('showPastMatchesChanged', { detail: newValue }));
    };

    const handleToggleIncludeForfait = () => {
        hapticPatterns.toggle();
        const newValue = !includeForfait;
        setIncludeForfait(newValue);
        localStorage.setItem(INCLUDE_FORFAIT_STORAGE_KEY, newValue.toString());
        window.dispatchEvent(new CustomEvent(INCLUDE_FORFAIT_EVENT, { detail: newValue }));
    };

    const handleSelectLeague = (league: string) => {
        hapticPatterns.tap();
        setDefaultLeague(league);
        localStorage.setItem('defaultLeague', league);
        setShowLeagueSelector(false);
        // Dispatch event to notify LeagueView
        window.dispatchEvent(new CustomEvent('defaultLeagueChanged', { detail: league }));
    };

    const handleClearDefaultLeague = () => {
        hapticPatterns.tap();
        setDefaultLeague('');
        localStorage.removeItem('defaultLeague');
        setShowLeagueSelector(false);
        window.dispatchEvent(new CustomEvent('defaultLeagueChanged', { detail: null }));
    };

    const handleSelectTheme = (newTheme: string) => {
        hapticPatterns.tap();
        setTheme(newTheme);
        localStorage.setItem('theme', newTheme);
        document.documentElement.setAttribute('data-theme', newTheme);
        // Update meta theme-color
        const themeColors: Record<string, string> = {
            oled: '#000000',
            gray: '#161616',
            white: '#f2f2f6',
        };
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) {
            meta.setAttribute('content', themeColors[newTheme]);
        }
        // Dispatch custom event for other components
        window.dispatchEvent(new CustomEvent('themeChanged', { detail: newTheme }));
        setShowThemeSelector(false);
    };

    const handleDmSansVariableChange = (enabled: boolean) => {
        hapticPatterns.toggle();
        setAppearance((current) => ({ ...current, dmSansVariable: enabled }));
        try {
            if (enabled) {
                window.localStorage.setItem(DM_SANS_VARIABLE_STORAGE_KEY, 'true');
            } else {
                window.localStorage.removeItem(DM_SANS_VARIABLE_STORAGE_KEY);
            }
        } catch {
            // Keep the preference for this visit when storage is unavailable.
        }
    };

    const handleTextSizeChange = (step: number) => {
        const nextStep = clampTextSizeStep(step);
        setAppearance((current) => ({ ...current, textSizeStep: nextStep }));
        try {
            if (nextStep === 0) {
                window.localStorage.removeItem(TEXT_SIZE_STORAGE_KEY);
            } else {
                window.localStorage.setItem(TEXT_SIZE_STORAGE_KEY, String(nextStep));
            }
        } catch {
            // Keep the preference for this visit when storage is unavailable.
        }
    };

    const textSizeBasePx = appearance.dmSansVariable && compactScreen ? TEXT_SIZE_COMPACT_BASE_PX : TEXT_SIZE_BASE_PX;
    const textSizePercentage = Math.round(getTextSizeScale(appearance.textSizeStep, textSizeBasePx) * 100);
    const textSizePosition = ((appearance.textSizeStep - TEXT_SIZE_MIN) / (TEXT_SIZE_MAX - TEXT_SIZE_MIN)) * 100;

    const notificationsSubtitle = !pushSupported
        ? 'Install Shotten to your home screen first'
        : notificationsBusy
            ? 'Updating…'
            : notificationsMessage
                ? notificationsMessage
                : notificationsEnabled
                    ? 'Attendance and kickoff alerts on this phone'
                    : 'Attendance and kickoff alerts';

    return (
        <div className="screen">
            <AbsencesSettingsSection playerId={playerId} />

            {/* Preferences */}
            <ListSection label="Preferences">
                <div style={{ opacity: notificationsBusy || !pushSupported ? 0.6 : 1 }}>
                    <Row
                        icon={<Bell size={16} />}
                        title="Notifications"
                        subtitle={notificationsSubtitle}
                        trailing={
                            <Switch
                                checked={notificationsEnabled}
                                onChange={() => pushSupported && handleToggleNotifications()}
                                disabled={!pushSupported || notificationsBusy}
                                aria-label="Notifications"
                            />
                        }
                    />
                </div>

                <Row
                    icon={<Smartphone size={16} />}
                    title="Haptic feedback"
                    subtitle="Vibration on actions"
                    trailing={
                        <Switch
                            checked={hapticFeedback}
                            onChange={handleToggleHaptic}
                            aria-label="Haptic feedback"
                        />
                    }
                />

                <Row
                    icon={<Users size={16} />}
                    title="Show full names"
                    subtitle={showFullNames ? 'Names visible on cards' : 'Compact attendance on cards'}
                    trailing={
                        <Switch
                            checked={showFullNames}
                            onChange={handleToggleFullNames}
                            aria-label="Show full names"
                        />
                    }
                />

                <Row
                    icon={<History size={16} />}
                    title="Show past matches"
                    subtitle={showPastMatches ? 'History on the board, scrolls to next' : 'Upcoming matches only'}
                    trailing={
                        <Switch
                            checked={showPastMatches}
                            onChange={handleTogglePastMatches}
                            aria-label="Show past matches"
                        />
                    }
                />

                <Row
                    icon={<Flag size={16} />}
                    title="Count forfait matches"
                    subtitle={includeForfait ? 'Forfaits count toward attendance %' : 'Forfaits left out of attendance %'}
                    trailing={
                        <Switch
                            checked={includeForfait}
                            onChange={handleToggleIncludeForfait}
                            aria-label="Count forfait matches in attendance percentage"
                        />
                    }
                />

                <Row
                    icon={<Palette size={16} />}
                    title="Appearance"
                    subtitle={themeLabels[theme]}
                    chevron
                    onClick={() => {
                        hapticPatterns.tap();
                        setShowThemeSelector(true);
                    }}
                />

                {leagues.length > 1 && (
                    <Row
                        icon={<Trophy size={16} />}
                        title="Default league"
                        subtitle={defaultLeague || 'Auto-select (Mechelen preferred)'}
                        chevron
                        onClick={() => {
                            hapticPatterns.tap();
                            setShowLeagueSelector(true);
                        }}
                    />
                )}
            </ListSection>

            {/* Display */}
            <ListSection
                label="Display"
                footer="On this device only. 100% keeps the current Shotten size."
            >
                <Row
                    icon={<Type size={16} />}
                    title="DM Sans Variable"
                    subtitle={appearance.dmSansVariable ? 'On · local variable font · opsz 14' : 'Off · current Shotten font'}
                    trailing={
                        <Switch
                            checked={appearance.dmSansVariable}
                            onChange={handleDmSansVariableChange}
                            aria-label="Use DM Sans Variable"
                        />
                    }
                />
                <div className="text-size-control">
                    <span className="flex-center text-size-control-icon" aria-hidden="true">
                        <ALargeSmall size={16} />
                    </span>
                    <label id="text-size-title" htmlFor="text-size">Text size</label>
                    <output id="text-size-value" htmlFor="text-size">{textSizePercentage}%</output>
                    <input
                        id="text-size"
                        className="text-size-range"
                        type="range"
                        min={TEXT_SIZE_MIN}
                        max={TEXT_SIZE_MAX}
                        step={1}
                        value={appearance.textSizeStep}
                        onChange={(event) => handleTextSizeChange(Number(event.target.value))}
                        style={{ '--v': `${textSizePosition}%` } as CSSProperties}
                        aria-labelledby="text-size-title"
                        aria-valuetext={`${textSizePercentage}%`}
                    />
                    <div className="text-size-ends" aria-hidden="true">
                        <span>A</span>
                        <span>A</span>
                    </div>
                </div>
            </ListSection>

            {/* Team: per-match captain tools live in each match's ⋯ menu */}
            <ListSection label="Team">
                <Row
                    icon={<UserCog size={16} />}
                    title="Manage players"
                    subtitle="Add, edit or remove players"
                    chevron
                    onClick={() => {
                        hapticPatterns.tap();
                        push({ kind: 'players' });
                    }}
                />
            </ListSection>

            {/* App */}
            <ListSection label="App">
                <Row
                    icon={<RefreshCw size={16} />}
                    title="Version history"
                    subtitle={getVersionSubtitle(whatsNew)}
                    chevron
                    trailing={
                        whatsNew.unseenCount > 0 ? (
                            <span className="chip" data-tone="accent">New</span>
                        ) : undefined
                    }
                    onClick={() => {
                        hapticPatterns.tap();
                        push({ kind: 'version' });
                    }}
                />
                {isHiddenAdminUnlocked && (
                    <Row
                        icon={<Bell size={16} />}
                        title="Hidden admin"
                        subtitle="Worker dashboard for private network"
                        chevron
                        onClick={() => {
                            hapticPatterns.tap();
                            push({ kind: 'admin' });
                        }}
                    />
                )}
            </ListSection>

            {/* Developer Settings - Only on localhost */}
            {isLocalhost && (
                <ListSection label="Developer">
                    <Row
                        icon={useMock ? <Database size={16} /> : <Wifi size={16} />}
                        title="Data source"
                        subtitle={useMock ? 'Mock data' : 'Live backend'}
                        trailing={
                            <Switch
                                checked={!useMock}
                                onChange={handleToggleMock}
                                aria-label="Use live backend"
                            />
                        }
                    />
                    <Row
                        icon={useMock ? <WifiOff size={16} /> : <Wifi size={16} />}
                        title="Backend status"
                        subtitle={useMock ? 'Offline' : 'Connected'}
                    />
                </ListSection>
            )}

            {/* Account */}
            <ListSection label="Account">
                <Row
                    icon={<User size={16} />}
                    title={playerName || 'Player'}
                    subtitle="Signed in on this device"
                />
                <Row
                    icon={<LogOut size={16} />}
                    title="Sign out"
                    subtitle="Switch to a different player"
                    destructive
                    onClick={() => {
                        hapticPatterns.tap();
                        onLogout();
                    }}
                />
            </ListSection>

            {/* Default League Selector */}
            <Sheet
                open={showLeagueSelector}
                onClose={() => setShowLeagueSelector(false)}
                title="Default league"
            >
                <div className="list-section" role="listbox" aria-label="Default league">
                    <button
                        className="row"
                        role="option"
                        aria-selected={defaultLeague === ''}
                        onClick={handleClearDefaultLeague}
                    >
                        <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ display: 'block', fontWeight: 600, fontSize: 'var(--fs-sm)' }}>
                                Auto-select
                            </span>
                            <span style={{ display: 'block', fontSize: 'var(--fs-2xs)', color: 'var(--text-3)' }}>
                                Prefer Mechelen if available
                            </span>
                        </span>
                        {defaultLeague === '' && <Check size={17} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
                    </button>
                    {leagues.map((league) => (
                        <button
                            key={league}
                            className="row"
                            role="option"
                            aria-selected={defaultLeague === league}
                            onClick={() => handleSelectLeague(league)}
                        >
                            <span style={{ flex: 1, fontWeight: 600, fontSize: 'var(--fs-sm)', textAlign: 'left' }}>
                                {league}
                            </span>
                            {defaultLeague === league && (
                                <Check size={17} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                            )}
                        </button>
                    ))}
                </div>
            </Sheet>

            {/* Theme Selector */}
            <Sheet
                open={showThemeSelector}
                onClose={() => setShowThemeSelector(false)}
                title="Appearance"
            >
                <div className="list-section" role="listbox" aria-label="Theme">
                    {([
                        { id: 'oled', label: 'OLED Black', description: 'Pure black for OLED displays', swatch: '#000000', swatchBorder: 'rgba(255,255,255,0.2)' },
                        { id: 'gray', label: 'Legacy Gray', description: 'Soft dark gray, from T3 Code', swatch: '#161616', swatchBorder: 'rgba(255,255,255,0.2)' },
                        { id: 'white', label: 'White', description: 'Clean light theme', swatch: '#ffffff', swatchBorder: 'rgba(0,0,0,0.2)' },
                    ] as const).map((option) => (
                        <button
                            key={option.id}
                            className="row"
                            role="option"
                            aria-selected={theme === option.id}
                            onClick={() => handleSelectTheme(option.id)}
                            style={{ minHeight: 60 }}
                        >
                            <span
                                aria-hidden
                                style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: 10,
                                    background: option.swatch,
                                    border: `1px solid ${option.swatchBorder}`,
                                    flexShrink: 0,
                                }}
                            />
                            <span style={{ flex: 1, minWidth: 0 }}>
                                <span style={{ display: 'block', fontWeight: 600, fontSize: 'var(--fs-sm)' }}>
                                    {option.label}
                                </span>
                                <span style={{ display: 'block', fontSize: 'var(--fs-2xs)', color: 'var(--text-3)' }}>
                                    {option.description}
                                </span>
                            </span>
                            {theme === option.id && <Check size={17} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
                        </button>
                    ))}
                </div>
            </Sheet>

            {/* Legacy deep links (?modal=forfait / ?modal=respond) still land here. */}
            <ForfaitMatchesPage
                isOpen={isForfaitOpen}
                onClose={pop}
            />

            {/* Player Management Page */}
            <PlayerManagementPage
                isOpen={isPlayerManagementOpen}
                onClose={pop}
            />
            <VersionHistoryPage open={isVersionOpen} onClose={pop} />
            <HiddenAdminPage open={isHiddenAdminOpen} onClose={pop} />
            <RespondAsPlayerPage
                isOpen={isRespondAsPlayerOpen}
                onClose={pop}
            />
        </div>
    );
}
