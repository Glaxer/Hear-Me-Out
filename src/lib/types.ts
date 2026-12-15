export interface Tier {
	id: string;
	label: string;
	color: string;
}

/** tierId -> ordered list of item ids */
export type Placements = Record<string, string[]>;

export type TemplateVisibility = "public" | "unlisted";
/** tier_list: rank items into tiers; bracket: a knockout tournament between the items. */
/** "blind": a blind ranking, a top 12 filled one item at a time (see $lib/blind). */
/** "koth": king of the hill, every item challenges the current king (see $lib/koth). */
export type TemplateFormat = "tier_list" | "bracket" | "blind" | "koth";
export type ListVisibility = "public" | "unlisted" | "private";

export interface TemplateItem {
	id: string;
	label: string;
	/** Small thumbnail (256px) used in tier lists. */
	image_path: string | null;
	/** Large version for the image viewer; missing for items made before it existed. */
	full_image_path?: string | null;
	position: number;
}

export interface Template {
	id: string;
	owner_id: string;
	title: string;
	description: string;
	category: string;
	default_tiers: Tier[];
	/** Tier lists: the name of the row for items people can't rank. */
	unrankable_label: string;
	visibility: TemplateVisibility;
	format: TemplateFormat;
	/** Brackets only: random first round, or the order the items were added. */
	bracket_order: "shuffled" | "ordered";
	/** Brackets only: the fixed first round (see $lib/bracket). */
	bracket_seed: (string | null)[] | null;
	/** Made by the quick tier list: left out of "My templates". */
	is_quick?: boolean;
	/** Set when reports hid it: only the owner and admins can see it. */
	hidden_at?: string | null;
	list_count: number;
	created_at: string;
	profiles?: Profile | null;
}

export interface TierList {
	id: string;
	template_id: string;
	owner_id: string;
	title: string;
	tiers: Tier[];
	placements: Placements;
	/** Brackets and king of the hill: the winner of every match; blind: the top list. */
	picks?: (string | null)[] | null;
	/** King of the hill only: the order the items came in (see $lib/koth). */
	run_order?: string[] | null;
	visibility: ListVisibility;
	/** Set when reports hid it: only the owner and admins can see it. */
	hidden_at?: string | null;
	created_at: string;
	updated_at: string;
	profiles?: Profile | null;
	templates?: { title: string } | null;
}

/** The public part of a profile, as embedded in templates and tier lists. */
export interface Profile {
	username: string;
	avatar_path?: string | null;
}

/** One of your own tier lists, with what the cards need for a small preview. */
export interface MyList {
	id: string;
	title: string;
	tiers: Tier[];
	placements: Placements;
	picks: (string | null)[] | null;
	visibility: ListVisibility;
	updated_at: string;
	template_id: string;
	templates: {
		title: string;
		format: TemplateFormat;
		template_items: TemplateItem[];
	} | null;
}

/** The user's own ranking of a template (everyone has at most one). */
export interface OwnRanking {
	id: string;
	created_at: string;
	/** The king (king of the hill) or #1 (blind ranking), shown when asking to play again. */
	top: { label: string; image_path: string | null } | null;
}
