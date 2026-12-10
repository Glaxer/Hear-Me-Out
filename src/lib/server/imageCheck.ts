import { env } from "$env/dynamic/private";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Checks pictures with OpenAI's free moderation model before they're saved. Pictures go straight
 * from the browser into storage, so the server checks them when the template, quick list or
 * profile picture that uses them is saved.
 */

// Plain "violence" is left out: game art with swords and the like is fine
const BLOCKED = ["sexual", "sexual/minors", "violence/graphic"];
const AT_ONCE = 5;
/** Tuned on real uploads: see the "Picture check" lines in Vercel's logs. */
const SEXUAL_SCORE = 0.3;
const MODERATION_URL = "https://api.openai.com/v1/moderations";

export type ImageVerdict = "ok" | "blocked" | "unchecked";

export async function checkImage(url: string): Promise<ImageVerdict> {
	const key = env.OPENAI_API_KEY;
	if (!key) {
		console.warn("Picture check skipped: OPENAI_API_KEY isn't set");
		return "unchecked";
	}
	try {
		const res = await fetch(MODERATION_URL, {
			method: "POST",
			headers: {
				authorization: `Bearer ${key}`,
				"content-type": "application/json"
			},
			body: JSON.stringify({
				model: "omni-moderation-latest",
				input: [{ type: "image_url", image_url: { url } }]
			}),
			signal: AbortSignal.timeout(15_000)
		});
		if (!res.ok) {
			console.error("Picture check failed", res.status, await res.text());
			return "unchecked";
		}
		const body = await res.json();
		const result = body?.results?.[0] ?? {};
		const categories: Record<string, boolean> = result.categories ?? {};
		const scores: Record<string, number> = result.category_scores ?? {};
		// OpenAI's own flag only trips on explicit content; a lower bar on "sexual" also catches
		// lingerie and other suggestive pictures, which don't belong on a tier list site either
		const blocked =
			BLOCKED.some((c) => categories[c]) ||
			(scores.sexual ?? 0) >= SEXUAL_SCORE;
		console.log(
			`Picture check: ${blocked ? "blocked" : "ok"} (sexual ${(scores.sexual ?? 0).toFixed(3)}, graphic violence ${(scores["violence/graphic"] ?? 0).toFixed(3)})`
		);
		return blocked ? "blocked" : "ok";
	} catch (e) {
		// Down or slow: let the save through; reports still catch what slips past
		console.error("Picture check failed", e);
		return "unchecked";
	}
}

/** Runs checks a few at a time, to stay under OpenAI's rate limits. */
async function checkAll(urls: string[]): Promise<ImageVerdict[]> {
	const out: ImageVerdict[] = new Array(urls.length);
	let next = 0;
	async function worker() {
		while (next < urls.length) {
			const i = next++;
			out[i] = await checkImage(urls[i]);
		}
	}
	await Promise.all(
		Array.from({ length: Math.min(AT_ONCE, urls.length) }, worker)
	);
	return out;
}

interface ItemPictures {
	image_path: string | null;
	full_image_path: string | null;
}

/**
 * Positions of the items whose new picture is blocked. Pictures already saved on a template
 * were checked before, so only new ones are sent. Blocked files are deleted from storage.
 */
export async function blockedItemPictures(
	supabase: SupabaseClient,
	bucket: string,
	items: ItemPictures[],
	/** Copies of pictures from a template that's already saved (Duplicate). */
	skip: Set<string> = new Set()
): Promise<number[]> {
	const paths = items.map((i) => i.image_path).filter((p): p is string => !!p);
	if (!paths.length) return [];

	const { data: known } = await supabase
		.from("template_items")
		.select("image_path")
		.in("image_path", paths);
	const seen = new Set([...skip, ...(known ?? []).map((k) => k.image_path)]);

	const toCheck = items
		.map((item, position) => ({ item, position }))
		.filter(({ item }) => item.image_path && !seen.has(item.image_path));
	if (!toCheck.length) return [];

	const urls = toCheck.map(({ item }) =>
		publicUrl(supabase, bucket, item.full_image_path || item.image_path!)
	);
	const verdicts = await checkAll(urls);
	const blocked = toCheck.filter((_, i) => verdicts[i] === "blocked");
	if (blocked.length) {
		await supabase.storage
			.from(bucket)
			.remove(
				blocked.flatMap(({ item }) =>
					[item.image_path, item.full_image_path].filter(
						(p): p is string => !!p
					)
				)
			);
	}
	return blocked.map(({ position }) => position);
}

export function publicUrl(
	supabase: SupabaseClient,
	bucket: string,
	path: string
): string {
	return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** "The picture for “Ananas” can’t be used." with every blocked item named. */
export function blockedMessage(labels: string[]): string {
	const names = labels.map((l) => `“${l}”`);
	const list =
		names.length > 1
			? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
			: names[0];
	return `The picture for ${list} can’t be used, so it was removed. Pick another picture or save without one.`;
}
