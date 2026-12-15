import { MAX_BRACKET_ITEMS, type BracketOrder } from "$lib/bracket";
import { MAX_BLIND_ITEMS, MIN_BLIND_ITEMS } from "$lib/blind";
import { MAX_ITEMS } from "$lib/items";
import { MIN_KOTH_ITEMS } from "$lib/koth";
import { CATEGORIES, parseTiers, parseUnrankableLabel } from "$lib/tiers";
import type { TemplateFormat, TemplateVisibility, Tier } from "$lib/types";
import { parseTemplateVisibility } from "$lib/visibility";

export interface ParsedItem {
	/** Existing item id, or null for a new item. */
	id: string | null;
	label: string;
	image_path: string | null;
	full_image_path: string | null;
	position: number;
}

export interface ParsedTemplate {
	title: string;
	description: string;
	category: string;
	visibility: TemplateVisibility;
	format: TemplateFormat;
	bracketOrder: BracketOrder;
	tiers: Tier[];
	unrankableLabel: string;
	items: ParsedItem[];
}

/** Reads and validates the template form shared by the "new" and "edit" pages. */
export function readTemplateForm(
	form: FormData,
	userId: string
): { ok: true; value: ParsedTemplate } | { ok: false; error: string } {
	const title = String(form.get("title") ?? "").trim();
	const description = String(form.get("description") ?? "").trim();
	const category = String(form.get("category") ?? "Other");
	const tiers = parseTiers(form.get("tiers"));
	const visibility = parseTemplateVisibility(form.get("visibility"));
	const rawFormat = form.get("format");
	const format: TemplateFormat =
		rawFormat === "bracket" || rawFormat === "blind" || rawFormat === "koth"
			? rawFormat
			: "tier_list";
	const bracketOrder: BracketOrder =
		form.get("bracket_order") === "ordered" ? "ordered" : "shuffled";
	const maxItems =
		format === "bracket"
			? MAX_BRACKET_ITEMS
			: format === "blind"
				? MAX_BLIND_ITEMS
				: MAX_ITEMS;

	const ids = form.getAll("item_id").map((v) => String(v));
	const labels = form.getAll("item_label").map((v) => String(v).trim());
	const paths = form.getAll("item_image").map((v) => String(v));
	const fullPaths = form.getAll("item_full_image").map((v) => String(v));

	if (!title || title.length > 100)
		return {
			ok: false,
			error: "Give your template a title (max 100 characters)."
		};
	if (description.length > 500)
		return {
			ok: false,
			error: "Description is too long (max 500 characters)."
		};
	if (!(CATEGORIES as readonly string[]).includes(category))
		return { ok: false, error: "Pick a category." };
	if (!tiers)
		return { ok: false, error: "Every tier needs a name and a colour." };
	if (labels.length < 2)
		return { ok: false, error: "Add at least two items to rank." };
	if (format === "blind" && labels.length < MIN_BLIND_ITEMS)
		return {
			ok: false,
			error: `A blind ranking needs at least ${MIN_BLIND_ITEMS} items.`
		};
	if (format === "koth" && labels.length < MIN_KOTH_ITEMS)
		return {
			ok: false,
			error: `King of the hill needs at least ${MIN_KOTH_ITEMS} items.`
		};
	if (labels.length > maxItems)
		return {
			ok: false,
			error:
				format === "bracket"
					? `Brackets can have at most ${maxItems} items.`
					: format === "blind"
						? `Blind rankings can have at most ${maxItems} items.`
						: `Templates can have at most ${maxItems} items.`
		};
	if (labels.some((l) => !l || l.length > 80))
		return { ok: false, error: "Every item needs a name (max 80 characters)." };

	// Images are uploaded straight from the browser into the user's own folder; only accept those paths.
	const ownPrefix = `${userId}/`;
	const own = (path: string | undefined) =>
		path && path.startsWith(ownPrefix) && !path.includes("..") ? path : null;
	const items = labels.map((label, position) => {
		const id = ids[position] ?? "";
		const image_path = own(paths[position]);
		return {
			id: /^[0-9a-f-]{36}$/i.test(id) ? id : null,
			label,
			position,
			image_path,
			// A full-size image only makes sense together with a thumbnail
			full_image_path: image_path ? own(fullPaths[position]) : null
		};
	});

	return {
		ok: true,
		value: {
			title,
			description,
			category,
			visibility,
			format,
			bracketOrder,
			tiers,
			unrankableLabel: parseUnrankableLabel(form.get("unrankable_label")),
			items
		}
	};
}
