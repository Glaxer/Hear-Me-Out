/**
 * Blind ranking: the "blind" template format.
 *
 * Items are shown one at a time and you put each one in a free spot of the ranking without
 * knowing what comes next. A placed item can't be moved. Every item gets a spot (3 to 12 items).
 *
 * Shapes:
 * - order: the item ids in the order they're shown. Shuffled per ranking, or the template's own
 *   order (the creator picks, with the same setting as the bracket order).
 * - slots: the ranking, #1 first; null = still empty. Saved in tier_lists.picks.
 */

export const MIN_BLIND_ITEMS = 3;
export const MAX_BLIND_ITEMS = 12;

export type BlindSlots = (string | null)[];

export const slotCount = (itemCount: number) =>
	Math.min(MAX_BLIND_ITEMS, itemCount);

/** The order items are shown in: the template's order, or shuffled. */
export function dealOrder(
	itemIds: string[],
	shuffled: boolean,
	random: () => number = Math.random
): string[] {
	const ids = [...itemIds];
	if (!shuffled) return ids;
	for (let i = ids.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[ids[i], ids[j]] = [ids[j], ids[i]];
	}
	return ids;
}

export interface BlindState {
	order: string[];
	slots: BlindSlots;
}

export function startBlind(order: string[]): BlindState {
	return {
		order,
		slots: Array(slotCount(order.length)).fill(null)
	};
}

export const handledCount = (s: BlindState) => s.slots.filter(Boolean).length;

export const emptySlots = (s: BlindState) =>
	s.slots.filter((x) => x === null).length;

/** Done when every spot is filled. */
export const isDone = (s: BlindState) => emptySlots(s) === 0;

/** The item to place right now, or null when done. */
export const currentItem = (s: BlindState): string | null =>
	isDone(s) ? null : (s.order[handledCount(s)] ?? null);

export function place(s: BlindState, slot: number): BlindState {
	const item = currentItem(s);
	if (!item || s.slots[slot] !== null) return s;
	const slots = [...s.slots];
	slots[slot] = item;
	return { ...s, slots };
}

/**
 * Reads a draft back from browser storage; null if it doesn't fit these items any more
 * (the template was changed since).
 */
export function restoreBlind(
	raw: unknown,
	itemIds: string[]
): BlindState | null {
	if (!raw || typeof raw !== "object") return null;
	const { order, slots } = raw as Partial<BlindState>;
	const ids = new Set(itemIds);
	if (
		!Array.isArray(order) ||
		!Array.isArray(slots) ||
		order.length !== itemIds.length ||
		new Set(order).size !== order.length ||
		!order.every((id) => ids.has(id)) ||
		slots.length !== slotCount(itemIds.length)
	)
		return null;
	const state = { order, slots } as BlindState;
	// The placed items must be exactly the ones shown so far
	const shown = order.slice(0, handledCount(state));
	const used = slots.filter((x): x is string => !!x);
	if (used.length !== shown.length || !shown.every((id) => used.includes(id)))
		return null;
	return state;
}

/**
 * Reads a finished ranking sent by the browser: every spot filled, with different items
 * from this template. Returns the spots (#1 first) or null.
 */
export function parseBlindSlots(
	raw: unknown,
	itemIds: string[]
): string[] | null {
	let value: unknown = raw;
	if (typeof raw === "string") {
		try {
			value = JSON.parse(raw);
		} catch {
			return null;
		}
	}
	const ids = new Set(itemIds);
	if (
		!Array.isArray(value) ||
		value.length !== slotCount(itemIds.length) ||
		!value.every((v) => typeof v === "string" && ids.has(v)) ||
		new Set(value).size !== value.length
	)
		return null;
	return value as string[];
}

export interface BlindVerdictRow {
	itemId: string;
	/** Average points: #1 of 12 gets 12, #12 gets 1. */
	score: number;
	/** Average spot when placed (1 = top), or null if never placed. */
	averageSpot: number | null;
	placed: number;
	/** Highest and lowest spot anyone gave it (1 = top), or null if never placed. */
	best: number | null;
	worst: number | null;
	/** How spread out its spots are (standard deviation, in spots). */
	spread: number;
}

/** The verdict: every item scored over all rankings (higher spots score more), best first. */
export function blindVerdict(
	itemIds: string[],
	rankings: { picks: (string | null)[] | null }[]
): BlindVerdictRow[] {
	const size = slotCount(itemIds.length);
	const valid = rankings
		.map((r) => r.picks ?? [])
		.filter((p) => p.length === size);
	const rows = itemIds.map((itemId) => {
		let points = 0;
		const spots: number[] = [];
		for (const picks of valid) {
			const spot = picks.indexOf(itemId);
			if (spot === -1) continue;
			spots.push(spot + 1);
			points += size - spot;
		}
		const placed = spots.length;
		const average = placed ? spots.reduce((a, b) => a + b, 0) / placed : null;
		return {
			itemId,
			score: valid.length ? points / valid.length : 0,
			averageSpot: average,
			placed,
			best: placed ? Math.min(...spots) : null,
			worst: placed ? Math.max(...spots) : null,
			spread:
				average === null
					? 0
					: Math.sqrt(
							spots.reduce((sum, s) => sum + (s - average) ** 2, 0) / placed
						)
		};
	});
	return rows.sort((a, b) => b.score - a.score);
}

/** Items need this many placements to be called "divisive". */
const DIVISIVE_MIN_PLACED = 3;
/** Spread (as a share of the whole ranking) above which an item counts as divisive. */
const DIVISIVE_MIN_SPREAD = 0.25;

/** Up to three items people placed furthest apart, most divisive first. */
export function blindDivisive(
	rows: BlindVerdictRow[],
	slots: number
): BlindVerdictRow[] {
	if (slots < 2) return [];
	return rows
		.filter(
			(r) =>
				r.placed >= DIVISIVE_MIN_PLACED &&
				r.spread / (slots - 1) >= DIVISIVE_MIN_SPREAD
		)
		.sort((a, b) => b.spread - a.spread)
		.slice(0, 3);
}
