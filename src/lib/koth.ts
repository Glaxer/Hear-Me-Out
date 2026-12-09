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

/** Who the current king has beaten (including the king it took the crown from), oldest first. */
export function beatenByKing(s: KothState): string[] {
	return reigns(s).at(-1)?.beat ?? [];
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

export interface Reign {
	king: string;
	/** The match it took the crown in (0-based), or null for the item that opened the hill. */
	crownedIn: number | null;
	/** Who it beat: the king it took the crown from, then every challenger it held off. */
	beat: string[];
	/** Who took the crown from it, and in which match (0-based); null if it's still king. */
	lostTo: { item: string; match: number } | null;
}

/** Who held the crown, in order: one entry per king, with who it beat and who dethroned it. */
export function reigns(s: KothState): Reign[] {
	if (!s.order.length) return [];
	const list: Reign[] = [
		{ king: s.order[0], crownedIn: null, beat: [], lostTo: null }
	];
	s.winners.forEach((winner, i) => {
		const current = list[list.length - 1];
		const challenger = s.order[i + 1];
		if (winner === current.king) current.beat.push(challenger);
		else {
			current.lostTo = { item: challenger, match: i };
			list.push({
				king: challenger,
				crownedIn: i,
				beat: [current.king],
				lostTo: null
			});
		}
	});
	return list;
}

/** "a|b" with the ids sorted, so a pair has one key whichever way round it met. */
const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Per pair of items that met: how often each one won. */
export type PairStats = Record<string, Record<string, number>>;

/** Counts every match in these runs: for each pair that met, how many times each side won. */
export function pairStats(runs: KothState[]): PairStats {
	const stats: PairStats = {};
	for (const run of runs)
		run.winners.forEach((winner, i) => {
			const a = kingAt(run, i);
			const b = run.order[i + 1];
			if (!a || !b) return;
			const key = pairKey(a, b);
			stats[key] ??= {};
			stats[key][winner] = (stats[key][winner] ?? 0) + 1;
		});
	return stats;
}

/** A pair needs to have met this many times to show up in the verdict's head to head. */
export const MIN_MEETINGS = 3;

/** Hottest takes need this many other runs to compare against. */
export const MIN_OTHER_RUNS = 2;

/** Where every item stands on the leaderboard of a set of runs (1 = best; ties share a place). */
export interface KothRanks {
	ranks: Record<string, number>;
	runs: number;
}

export function overallRanks(itemIds: string[], runs: KothState[]): KothRanks {
	const rows = kothVerdict(itemIds, runs).rows;
	const better = (a: KothVerdictRow, b: KothVerdictRow) =>
		a.crowned > b.crowned ||
		(a.crowned === b.crowned &&
			(a.reign > b.reign ||
				(a.reign === b.reign && a.knockouts > b.knockouts)));
	const ranks: Record<string, number> = {};
	for (const row of rows)
		ranks[row.itemId] = 1 + rows.filter((r) => better(r, row)).length;
	return { ranks, runs: runs.length };
}

export interface KothTake {
	winner: string;
	loser: string;
	/** Their places on everyone else's leaderboard. */
	winnerRank: number;
	loserRank: number;
}

/**
 * Up to three matches in this run where you kept or crowned an item that ranks well below the
 * one you dropped, going by everyone else's leaderboard. Biggest gaps first.
 */
export function kothHotTakes(run: KothState, others: KothRanks): KothTake[] {
	const takes: KothTake[] = [];
	run.winners.forEach((winner, i) => {
		const a = kingAt(run, i);
		const b = run.order[i + 1];
		const loser = winner === a ? b : a;
		const winnerRank = others.ranks[winner];
		const loserRank = others.ranks[loser];
		if (winnerRank && loserRank && winnerRank - loserRank >= 2)
			takes.push({ winner, loser, winnerRank, loserRank });
	});
	return takes
		.sort((x, y) => y.winnerRank - y.loserRank - (x.winnerRank - x.loserRank))
		.slice(0, 3);
}

export interface KothVerdictRow {
	itemId: string;
	/** Runs it won. */
	crowned: number;
	/** Wins in a row as king, on average over every run (0 in runs where it never was king). */
	reign: number;
	/** Kings it took the crown from, over every run. */
	knockouts: number;
}

export interface HeadToHead {
	/** The one that won more often of the two. */
	leader: string;
	other: string;
	leaderWins: number;
	meetings: number;
}

/** Everyone's runs combined: a leaderboard of every item, and the pairs that met most often. */
export function kothVerdict(
	itemIds: string[],
	runs: KothState[]
): { rows: KothVerdictRow[]; headToHead: HeadToHead[] } {
	const rows = new Map<string, KothVerdictRow>(
		itemIds.map((id) => [
			id,
			{ itemId: id, crowned: 0, reign: 0, knockouts: 0 }
		])
	);
	for (const run of runs) {
		const king = champion(run);
		if (king && rows.has(king)) rows.get(king)!.crowned++;
		for (const r of reigns(run)) {
			const row = rows.get(r.king);
			if (!row) continue;
			row.reign += r.beat.length;
			if (r.crownedIn !== null) row.knockouts++;
		}
	}
	const n = Math.max(1, runs.length);
	for (const row of rows.values()) row.reign /= n;
	const sorted = [...rows.values()].sort(
		(a, b) =>
			b.crowned - a.crowned || b.reign - a.reign || b.knockouts - a.knockouts
	);

	const headToHead = Object.entries(pairStats(runs))
		.flatMap(([key, counts]) => {
			const [a, b] = key.split("|");
			if (!rows.has(a) || !rows.has(b)) return [];
			const aWins = counts[a] ?? 0;
			const bWins = counts[b] ?? 0;
			const meetings = aWins + bWins;
			if (meetings < MIN_MEETINGS) return [];
			return [
				aWins >= bWins
					? { leader: a, other: b, leaderWins: aWins, meetings }
					: { leader: b, other: a, leaderWins: bWins, meetings }
			];
		})
		.sort((x, y) => y.meetings - x.meetings)
		.slice(0, 3);

	return { rows: sorted, headToHead };
}
