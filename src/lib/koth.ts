import { dealOrder } from "./blind";
import { MAX_ITEMS } from "./items";

/**
 * King of the hill: the "koth" template format.
 *
 * One run deals the items in an order. The first item is king, and every next item challenges
 * the king: you keep the king ("Pass") or crown the challenger ("King"). Whoever is king after
 * the last match is the champion. A run of n items has n - 1 matches.
 *
 * Shapes:
 * - order: the item ids in the order they come in. Shuffled per run, or the template's own
 *   order (the same setting as the bracket order). Saved in tier_lists.run_order.
 * - winners: the winner of every match so far. Saved in tier_lists.picks.
 */

export const MIN_KOTH_ITEMS = 3;
export const MAX_KOTH_ITEMS = MAX_ITEMS;
/** Up to this many matches the progress bar has one segment per match. */
export const SEGMENTED_MAX = 12;

export { dealOrder };

export interface KothState {
	order: string[];
	winners: string[];
}

export const startKoth = (order: string[]): KothState => ({
	order,
	winners: []
});

export const matchCount = (s: KothState) => Math.max(0, s.order.length - 1);

export const isDone = (s: KothState) => s.winners.length >= matchCount(s);

/** The king going into match `i` (0-based). */
export const kingAt = (s: KothState, i: number): string =>
	i === 0 ? s.order[0] : s.winners[i - 1];

export const currentKing = (s: KothState) => kingAt(s, s.winners.length);

/** The item challenging the king now, or null when the run is done. */
export const currentChallenger = (s: KothState): string | null =>
	isDone(s) ? null : (s.order[s.winners.length + 1] ?? null);

export const champion = (s: KothState): string | null =>
	s.order.length ? currentKing(s) : null;

/** Keep the king (false) or crown the challenger (true). */
export function pick(s: KothState, crown: boolean): KothState {
	const challenger = currentChallenger(s);
	if (!challenger) return s;
	return {
		...s,
		winners: [...s.winners, crown ? challenger : currentKing(s)]
	};
}

export const undo = (s: KothState): KothState =>
	s.winners.length ? { ...s, winners: s.winners.slice(0, -1) } : s;

/** The challengers the current king has beaten since it was crowned, oldest first. */
export function beatenByKing(s: KothState): string[] {
	const king = currentKing(s);
	const beaten: string[] = [];
	for (let i = s.winners.length - 1; i >= 0; i--) {
		if (s.winners[i] !== king) break;
		const challenger = s.order[i + 1];
		// The match where the king itself came in as challenger ends its reign's start
		if (challenger === king) break;
		beaten.unshift(challenger);
	}
	return beaten;
}

function validRun(order: string[], winners: string[]): boolean {
	let king = order[0];
	for (let i = 0; i < winners.length; i++) {
		const challenger = order[i + 1];
		if (winners[i] !== king && winners[i] !== challenger) return false;
		king = winners[i];
	}
	return true;
}

function isOrderOf(order: unknown, itemIds: string[]): order is string[] {
	const ids = new Set(itemIds);
	return (
		Array.isArray(order) &&
		order.length === itemIds.length &&
		order.every((id) => typeof id === "string" && ids.has(id)) &&
		new Set(order).size === order.length
	);
}

/**
 * Reads a draft back from browser storage; null if it doesn't fit these items any more
 * (the template was changed since).
 */
export function restoreKoth(raw: unknown, itemIds: string[]): KothState | null {
	if (!raw || typeof raw !== "object") return null;
	const { order, winners } = raw as Partial<KothState>;
	if (
		!isOrderOf(order, itemIds) ||
		!Array.isArray(winners) ||
		winners.length > order.length - 1 ||
		!validRun(order, winners)
	)
		return null;
	return { order, winners };
}

function parseJson(raw: unknown): unknown {
	if (typeof raw !== "string") return raw;
	try {
		return JSON.parse(raw);
	} catch {
		return null;
	}
}

/**
 * Reads a finished run sent by the browser: the order is every item of this template once,
 * and every match has a winner that was in it. Returns the run or null.
 */
export function parseKothRun(
	rawOrder: unknown,
	rawWinners: unknown,
	itemIds: string[]
): KothState | null {
	const order = parseJson(rawOrder);
	const winners = parseJson(rawWinners);
	if (
		!isOrderOf(order, itemIds) ||
		!Array.isArray(winners) ||
		winners.length !== order.length - 1 ||
		!validRun(order, winners as string[])
	)
		return null;
	return { order, winners: winners as string[] };
}

/** A saved run from a tier_lists row, or null if it isn't a complete run. */
export function savedRun(list: {
	run_order?: string[] | null;
	picks?: (string | null)[] | null;
}): KothState | null {
	const order = list.run_order ?? [];
	const winners = (list.picks ?? []).filter((p): p is string => !!p);
	if (order.length < 2 || winners.length !== order.length - 1) return null;
	return { order, winners };
}
