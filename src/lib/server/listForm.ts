import { parsePicks, type Slot } from "$lib/bracket";
import { parseBlindSlots } from "$lib/blind";
import { parseKothRun } from "$lib/koth";
import { parsePlacements, parseTiers } from "$lib/tiers";
import type {
	ListVisibility,
	Placements,
	TemplateItem,
	Tier
} from "$lib/types";
import { parseListVisibility } from "$lib/visibility";

export type ListFormResult =
	| {
			ok: true;
			value: {
				title: string;
				visibility: ListVisibility;
				tiers: Tier[];
				placements: Placements;
			};
	  }
	| { ok: false; error: string };

/** Reads and validates the tier list form shared by the "rank" and "edit" pages. */
export function readListForm(
	form: FormData,
	items: TemplateItem[]
): ListFormResult {
	const title = String(form.get("title") ?? "").trim();
	const visibility = parseListVisibility(form.get("visibility"));
	const tiers = parseTiers(form.get("tiers"));

	if (!title || title.length > 100)
		return {
			ok: false,
			error: "Give your tier list a title (max 100 characters)."
		};
	if (!tiers) return { ok: false, error: "Every tier needs a name." };

	const placements = parsePlacements(
		form.get("placements"),
		tiers,
		new Set(items.map((i) => i.id))
	);
	if (!placements)
		return {
			ok: false,
			error: "Something went wrong reading your ranking. Please try again."
		};

	return { ok: true, value: { title, visibility, tiers, placements } };
}

/** Reads and validates a filled-out bracket (the "rank" and "edit" pages of bracket templates). */
export function readBracketForm(
	form: FormData,
	seed: Slot[] | null
):
	| {
			ok: true;
			value: {
				title: string;
				visibility: ListVisibility;
				tiers: Tier[];
				placements: Placements;
				picks: string[];
			};
	  }
	| { ok: false; error: string } {
	const title = String(form.get("title") ?? "").trim();
	const visibility = parseListVisibility(form.get("visibility"));
	if (!title || title.length > 100)
		return {
			ok: false,
			error: "Give your bracket a title (max 100 characters)."
		};
	if (!seed)
		return { ok: false, error: "This bracket isn’t set up yet. Try again." };
	const picks = parsePicks(form.get("picks"), seed);
	if (!picks)
		return { ok: false, error: "Pick a winner in every match first." };
	return {
		ok: true,
		value: { title, visibility, tiers: [], placements: {}, picks }
	};
}

/** Reads and validates a finished blind ranking: every spot of the top list filled. */
export function readBlindForm(
	form: FormData,
	items: TemplateItem[]
):
	| {
			ok: true;
			value: {
				title: string;
				visibility: ListVisibility;
				tiers: Tier[];
				placements: Placements;
				picks: string[];
			};
	  }
	| { ok: false; error: string } {
	const title = String(form.get("title") ?? "").trim();
	const visibility = parseListVisibility(form.get("visibility"));
	if (!title || title.length > 100)
		return {
			ok: false,
			error: "Give your blind ranking a title (max 100 characters)."
		};
	const picks = parseBlindSlots(
		form.get("picks"),
		items.map((i) => i.id)
	);
	if (!picks) return { ok: false, error: "Fill every spot first." };
	return {
		ok: true,
		value: { title, visibility, tiers: [], placements: {}, picks }
	};
}

/** Reads and validates a finished king of the hill run: every match has a winner. */
export function readKothForm(
	form: FormData,
	items: TemplateItem[]
):
	| {
			ok: true;
			value: {
				title: string;
				visibility: ListVisibility;
				tiers: Tier[];
				placements: Placements;
				picks: string[];
				run_order: string[];
			};
	  }
	| { ok: false; error: string } {
	const title = String(form.get("title") ?? "").trim();
	const visibility = parseListVisibility(form.get("visibility"));
	if (!title || title.length > 100)
		return {
			ok: false,
			error: "Give your king of the hill a title (max 100 characters)."
		};
	const run = parseKothRun(
		form.get("run_order"),
		form.get("picks"),
		items.map((i) => i.id)
	);
	if (!run) return { ok: false, error: "Pick a winner in every match first." };
	return {
		ok: true,
		value: {
			title,
			visibility,
			tiers: [],
			placements: {},
			picks: run.winners,
			run_order: run.order
		}
	};
}

/** Just the title and who can see it (editing a saved blind ranking). */
export function readListMeta(
	form: FormData
):
	| { ok: true; value: { title: string; visibility: ListVisibility } }
	| { ok: false; error: string } {
	const title = String(form.get("title") ?? "").trim();
	const visibility = parseListVisibility(form.get("visibility"));
	if (!title || title.length > 100)
		return { ok: false, error: "Give it a title (max 100 characters)." };
	return { ok: true, value: { title, visibility } };
}
