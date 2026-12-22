import { buildUrl } from './navStack';

/** Absolute link that opens a match in the app. */
export function matchLink(matchId: number): string {
    return window.location.origin + buildUrl('/', '', 'home', [{ kind: 'match', id: matchId.toString() }]);
}
