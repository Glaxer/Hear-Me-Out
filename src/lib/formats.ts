import type { TemplateFormat } from "./types";

/** What one filled-out template is called, in a sentence: "Save your bracket". */
export function formatNoun(format: TemplateFormat | null | undefined): string {
	if (format === "bracket") return "bracket";
	if (format === "blind") return "blind ranking";
	if (format === "koth") return "king of the hill";
	return "tier list";
}

/** The format as a label on its own: "Blind ranking". */
export function formatLabel(format: TemplateFormat | null | undefined): string {
	const noun = formatNoun(format);
	return noun[0].toUpperCase() + noun.slice(1);
}

/** Short label for a chip on template cards ("Tier list" templates get none). */
export function formatChip(
	format: TemplateFormat | null | undefined
): string | null {
	if (format === "bracket") return "Bracket";
	if (format === "blind") return "Blind ranking";
	if (format === "koth") return "King of the hill";
	return null;
}
