import {
    PUSH_API_URL,
    ensureServiceWorker,
    isWebPushSupported,
    matchesVapidKey,
    subscribeWebPush,
} from './webPushClient';
import { translate } from './i18n';

const NOTIFICATIONS_KEY = 'notificationsEnabled';
const PROMPT_SEEN_KEY = 'pushPromptSeen';
/** Fired when the notifications preference changes outside Settings. */
export const NOTIFICATIONS_PREF_EVENT = 'notificationsPrefChanged';

export function setNotificationsPref(enabled: boolean): void {
    localStorage.setItem(NOTIFICATIONS_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent<boolean>(NOTIFICATIONS_PREF_EVENT, { detail: enabled }));
}

/**
 * True the first time a player could be offered reminders: supported here,
 * not decided yet (in Settings or in the browser) and never asked before.
 * Marks the offer as made.
 */
export function claimPushPrompt(): boolean {
    try {
        if (localStorage.getItem(PROMPT_SEEN_KEY) || localStorage.getItem(NOTIFICATIONS_KEY) !== null) return false;
        if (!isWebPushSupported() || Notification.permission === 'denied') return false;
        localStorage.setItem(PROMPT_SEEN_KEY, 'true');
        return true;
    } catch {
        return false;
    }
}

export type PushSettingsResult = {
    enabled: boolean;
    message: string;
};

// Devices with the hidden admin page unlocked also get admin pushes (e.g. a scrape started).
function isHiddenAdminUnlocked(): boolean {
    try {
        return localStorage.getItem('hiddenAdminUnlocked') === 'true';
    } catch {
        return false;
    }
}

async function postSubscription(path: '/subscribe' | '/unsubscribe', subscription: PushSubscription, playerId?: number) {
    const response = await fetch(`${PUSH_API_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            subscription: subscription.toJSON(),
            playerId,
            admin: isHiddenAdminUnlocked(),
        }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.ok === false) {
        throw new Error(data?.error || `Push API returned ${response.status}`);
    }
}

async function showWelcome(registration: ServiceWorkerRegistration) {
    try {
        await registration.showNotification(translate('push.welcome'), {
            body: translate('push.welcomeBody'),
            icon: '/icons/icon-192x192.png',
            badge: '/icons/badge-96x96.png',
            tag: 'shotten-welcome',
            data: { url: '/?view=settings' },
        });
    } catch {
        // Permission can be granted without a displayable notification on some browsers.
    }
}

export async function enableMatchPush(playerId: number): Promise<PushSettingsResult> {
    if (!isWebPushSupported()) {
        throw new Error(translate('push.unsupported'));
    }

    let permission = Notification.permission;
    if (permission === 'default') {
        permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') {
        throw new Error(translate('push.denied'));
    }

    const registration = await ensureServiceWorker();
    const subscription = await subscribeWebPush(registration);
    await postSubscription('/subscribe', subscription, playerId);
    await showWelcome(registration);

    return {
        enabled: true,
        message: translate('push.on'),
    };
}

export async function disableMatchPush(): Promise<PushSettingsResult> {
    if (!isWebPushSupported()) {
        return { enabled: false, message: translate('push.off') };
    }

    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription) {
        try {
            await postSubscription('/unsubscribe', subscription);
        } catch {
            // Still drop the local subscription so this device stops receiving.
        }
        await subscription.unsubscribe();
    }

    return { enabled: false, message: translate('push.off') };
}

export async function syncMatchPush(playerId: number, enabled: boolean): Promise<void> {
    if (!enabled || !isWebPushSupported() || Notification.permission !== 'granted') return;
    const registration = await ensureServiceWorker();
    const existing = await registration.pushManager.getSubscription();
    const subscription = existing && matchesVapidKey(existing) ? existing : await subscribeWebPush(registration);
    await postSubscription('/subscribe', subscription, playerId);
}
