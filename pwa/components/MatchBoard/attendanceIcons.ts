import { Check, Clock, HelpCircle, Moon, X } from 'lucide-react';

/** One icon per attendance group, shared by the match card and the match page. */
export const attendanceIcons = {
    present: Check,
    maybe: HelpCircle,
    notPresent: X,
    unknown: Clock,
    inactive: Moon,
} as const;
