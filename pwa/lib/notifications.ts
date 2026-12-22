import type { Match } from './mockData';
import { parseDate } from './dateUtils';
import type { Translate } from './i18n';

export type ReminderReason = 'missing' | 'maybe';
export type ReminderUrgency = 'high' | 'medium' | 'low';

export interface MatchReminder {
    matchId: number;
    matchName: string;
    matchDate: Date;
    reason: ReminderReason;
    urgency: ReminderUrgency;
    daysLeft: number;
    /** Translation keys; the message takes `{when}` (see reminderWhen). */
    labelKey: string;
    messageKey: string;
}

export interface NotificationSummary {
    count: number;
    items: MatchReminder[];
}

const REMINDER_WINDOW_DAYS = 14;
const SHEET_ITEM_LIMIT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

function getUrgency(daysLeft: number): ReminderUrgency {
    if (daysLeft <= 2) return 'high';
    if (daysLeft <= 6) return 'medium';
    return 'low';
}

export function reminderWhen(t: Translate, daysLeft: number): string {
    if (daysLeft <= 0) return t('rem.today');
    if (daysLeft === 1) return t('rem.tomorrow');
    return t('rem.inDays', { n: daysLeft });
}

/** "Tomorrow" is about the date, not about 24 hours from now. */
function calendarDaysBetween(fromTs: number, toTs: number): number {
    return Math.round((new Date(toTs).setHours(0, 0, 0, 0) - new Date(fromTs).setHours(0, 0, 0, 0)) / DAY_MS);
}

/** Message variants per reason and urgency (`rem.<reason>.<urgency>.<n>`). */
const MESSAGE_VARIANTS = 3;

export function buildMatchReminders(
    matches: Match[],
    playerId: number,
    now: Date = new Date()
): NotificationSummary {
    const nowTs = now.getTime();
    const latestTs = nowTs + REMINDER_WINDOW_DAYS * DAY_MS;

    const reminders = matches
        .map((match): MatchReminder | null => {
            const matchDate = parseDate(match.date);
            if (!matchDate) return null;

            const matchTs = matchDate.getTime();
            if (matchTs < nowTs || matchTs > latestTs) return null;

            const attendance = match.attendances?.find((item) => item.playerId === playerId);
            const reason: ReminderReason | null = !attendance
                ? 'missing'
                : attendance.status === 'Maybe'
                    ? 'maybe'
                    : null;

            if (!reason) return null;

            const urgency = getUrgency(Math.ceil((matchTs - nowTs) / DAY_MS));
            const daysLeft = calendarDaysBetween(nowTs, matchTs);

            return {
                matchId: match.id,
                matchName: match.name,
                matchDate,
                reason,
                urgency,
                daysLeft,
                labelKey: `rem.label.${reason}.${urgency}`,
                messageKey: `rem.${reason}.${urgency}.${match.id % MESSAGE_VARIANTS}`,
            };
        })
        .filter((item): item is MatchReminder => item !== null)
        .sort((a, b) => a.matchDate.getTime() - b.matchDate.getTime());

    return {
        count: reminders.length,
        items: reminders.slice(0, SHEET_ITEM_LIMIT),
    };
}
