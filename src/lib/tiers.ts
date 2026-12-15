import type { Placements, Tier } from "./types";

export const CATEGORIES = [
	"Food & Drink",
	"Games",
	"Movies & TV",
	"Music",
	"Sports",
	"Work & Office",
	"Places",
	"Other"
] as const;

/** Classic tier colours, top to bottom. */
export const TIER_COLORS = [
	"#ff7f7f",
	"#ffbf7f",
	"#ffdf7f",
	"#ffff7f",
	"#bfff7f",
	"#7fff7f",
	"#7fffff",
	"#7fbfff",
	"#bf7fbf"
];

export const TIER_PRESETS: { name: string; colors: string[] }[] = [
	{ name: "Classic", colors: TIER_COLORS },
	{
		name: "Spectrum",
		colors: [
			"#ff8fab",
			"#ffab8f",
			"#ffd68f",
			"#fff08f",
			"#e3ff8f",
			"#abff8f",
			"#8fffb4",
			"#8fffda",
			"#8fe3ff",
			"#8fabff",
			"#988fff",
			"#be8fff",
			"#e38fff",
			"#ff8fda",
			"#ffd0c7",
			"#fff1c7",
			"#c7ffc7",
			"#c7ecff"
		]
	},
	{
		name: "Muted",
		colors: [
			"#ffffff",
			"#d4d4d8",
			"#9b9ba3",
			"#6f7079",
			"#4a4b53",
			"#c49a6c",
			"#8d6e63",
			"#1e3a5f",
			"#14161c"
		]
	}
];

/** Reads a typed hex code ("fb7", "#ffbb77"), or null if it isn't one. */
export function parseHex(input: string): string | null {
	let hex = input.trim().replace(/^#/, "").toLowerCase();
	if (/^[0-9a-f]{3}$/.test(hex)) hex = [...hex].map((c) => c + c).join("");
	return /^[0-9a-f]{6}$/.test(hex) ? `#${hex}` : null;
}

/** Longest tier name allowed (the label shrinks its text to fit long names). */
export const MAX_TIER_LABEL = 80;

/** Placements key for the row of items someone can't rank (they don't count in the verdict). */
export const UNRANKABLE = "__unrankable";
export const DEFAULT_UNRANKABLE_LABEL = "Unrankable";
export const MAX_UNRANKABLE_LABEL = 40;

/** Reads the creator's name for the row, falling back to the default. */
export function parseUnrankableLabel(raw: unknown): string {
	const label = typeof raw === "string" ? raw.trim() : "";
	return label
		? label.slice(0, MAX_UNRANKABLE_LABEL)
		: DEFAULT_UNRANKABLE_LABEL;
}

/** A tier name that's really meant for items people can't rank, like "Haven't seen" or "N/A". */
export function looksUnrankable(label: string): boolean {
	const name = label
		.trim()
		.toLowerCase()
		.replace(/[’`´]/g, "'")
		.replace(/[.!?]+$/, "");
	return /^(i )?(haven'?t|have not|havent|never|not|didn'?t|did not) (yet )?(seen|watched|played|tried|read|heard|been|eaten|used|listened)\b|^(n\/?a|na|skip|skipped|idk|unknown|unrankable|unranked|can'?t rank|cannot rank|no opinion|don'?t know|dont know|no idea|not sure|pass)$/.test(
		name
	);
}

export function newTierId(): string {
	return crypto.randomUUID().slice(0, 8);
}

export function defaultTiers(): Tier[] {
	return ["S", "A", "B", "C", "D"].map((label, i) => ({
		id: label.toLowerCase(),
		label,
		color: TIER_COLORS[i]
	}));
}

/**
 * Parses and validates tiers coming from a form field.
 * Returns null if the shape is wrong.
 */
export function parseTiers(raw: unknown): Tier[] | null {
	if (typeof raw !== "string") return null;
	try {
		const value = JSON.parse(raw);
		if (!Array.isArray(value) || value.length < 1 || value.length > 15)
			return null;
		const tiers: Tier[] = [];
		const seen = new Set<string>();
		for (const t of value) {
			if (
				typeof t?.id !== "string" ||
				typeof t?.label !== "string" ||
				typeof t?.color !== "string" ||
				!/^#[0-9a-fA-F]{6}$/.test(t.color) ||
				t.label.trim().length === 0 ||
				t.label.length > MAX_TIER_LABEL ||
				seen.has(t.id)
			) {
				return null;
			}
			seen.add(t.id);
			tiers.push({
				id: t.id.slice(0, 20),
				label: t.label.trim(),
				color: t.color
			});
		}
		return tiers;
	} catch {
		return null;
	}
}

/**
 * Parses placements and drops anything that doesn't match the given tiers and items,
 * so a tampered form can't store junk ids.
 */
export function parsePlacements(
	raw: unknown,
	tiers: Tier[],
	itemIds: Set<string>
): Placements | null {
	if (typeof raw !== "string") return null;
	try {
		const value = JSON.parse(raw);
		if (typeof value !== "object" || value === null || Array.isArray(value))
			return null;
		const used = new Set<string>();
		const result: Placements = {};
		for (const key of [...tiers.map((t) => t.id), UNRANKABLE]) {
			const ids = Array.isArray(value[key]) ? value[key] : [];
			const kept = ids.filter((id: unknown): id is string => {
				if (typeof id !== "string" || !itemIds.has(id) || used.has(id))
					return false;
				used.add(id);
				return true;
			});
			if (key !== UNRANKABLE || kept.length) result[key] = kept;
		}
		return result;
	} catch {
		return null;
	}
}

/** Item ids that are not placed in any tier, in template order. */
export function unrankedIds(
	allIds: string[],
	placements: Placements
): string[] {
	const placed = new Set(Object.values(placements).flat());
	return allIds.filter((id) => !placed.has(id));
}

/** Picks black or white text for a tier colour. */
export function textOn(hex: string): string {
	const n = parseInt(hex.slice(1), 16);
	const r = (n >> 16) & 255;
	const g = (n >> 8) & 255;
	const b = n & 255;
	return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#111" : "#fff";
}
