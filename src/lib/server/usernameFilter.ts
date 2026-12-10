import {
	RegExpMatcher,
	englishDataset,
	englishRecommendedTransformers
} from "obscenity";

/**
 * Catches offensive usernames. The obscenity package covers English (including tricks like
 * "fvck"); the lists below add what it misses, plus Danish.
 */

// Long and distinctive enough to match anywhere in a name
const ANYWHERE = [
	"schlong",
	"hitler",
	"fisse",
	"kusse",
	"tissemand",
	"kneppe",
	"røvhul",
	"perker",
	"neger",
	"bøsserøv",
	"luder",
	"lorte"
];

// Short or common: only when they're a whole part of the name ("Big_Dong", "BigDong42"),
// so "Pikachu", "Nazir" and "Hongkong" stay fine
const WHOLE_PART = [
	"dong",
	"boner",
	"nazi",
	"pedo",
	"jizz",
	"pik",
	"lort",
	"røv",
	"kælling",
	"svans"
];

// Real names the English list wrongly catches
const ALLOWED = ["annalise", "annalisa", "dickson", "dickens", "dickinson"];

const matcher = new RegExpMatcher({
	...englishDataset.build(),
	...englishRecommendedTransformers
});

const LEET: Record<string, string> = {
	"0": "o",
	"1": "i",
	"3": "e",
	"4": "a",
	"5": "s",
	"7": "t",
	"@": "a",
	$: "s"
};

/** "B1gD0ng_42" → ["big", "dong"] */
function parts(username: string): string[] {
	return username
		.replace(/([a-zæøå])([A-ZÆØÅ])/g, "$1 $2")
		.split(/[\s_]+|(?<=\D)(?=\d{2,})|(?<=\d{2,})(?=\D)/)
		.map((p) =>
			p
				.toLowerCase()
				.replace(/[013457@$]/g, (c) => LEET[c] ?? c)
				.replace(/\d/g, "")
		)
		.filter(Boolean);
}

export function isOffensiveUsername(username: string): boolean {
	// The package's own whitelist option made it miss other words, so allowed names are cut out first
	const rest = ALLOWED.reduce(
		(name, ok) => name.replaceAll(ok, " "),
		username.toLowerCase()
	);
	if (matcher.hasMatch(rest)) return true;
	const flat = parts(username).join("");
	if (ANYWHERE.some((w) => flat.includes(w))) return true;
	return parts(username).some((p) => WHOLE_PART.includes(p));
}

export const OFFENSIVE_USERNAME = "Pick a different username.";
