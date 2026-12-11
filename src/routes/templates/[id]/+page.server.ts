import { error, fail, redirect } from "@sveltejs/kit";
import { IMAGE_BUCKET } from "$lib/images";
import {
	isUuid,
	loadCountableRankings,
	loadOwnRanking,
	loadTemplate
} from "$lib/server/data";
import { blindVerdict, slotCount, type BlindVerdictRow } from "$lib/blind";
import {
	kothVerdict,
	savedRun,
	type HeadToHead,
	type KothState,
	type KothVerdictRow
} from "$lib/koth";
import type { TierList } from "$lib/types";
import { computeVerdict, VERDICT_MIN_LISTS, type Verdict } from "$lib/verdict";
import {
	champion,
	championTally,
	closestMatches,
	consensusBracket,
	type Slot
} from "$lib/bracket";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, url }) => {
	if (!isUuid(params.id)) error(404, "Template not found");
	const { template, items } = await loadTemplate(locals.supabase, params.id);

	// Public lists for this template, plus the viewer's own private ones (RLS handles visibility)
	let query = locals.supabase
		.from("tier_lists")
		.select(
			"id, owner_id, title, tiers, placements, picks, visibility, updated_at, profiles(username, avatar_path)"
		)
		.eq("template_id", params.id);
	// Others' link-only lists stay off this page; your own lists all show
	query = locals.user
		? query.or(`visibility.eq.public,owner_id.eq.${locals.user.id}`)
		: query.eq("visibility", "public");
	const { data: lists } = await query
		.order("updated_at", { ascending: false })
		.limit(60);
	const shownLists = (lists ?? []) as unknown as TierList[];

	// The verdict is hidden until you've ranked it yourself, so it can't sway your own ranking.
	// It's only calculated (and sent to the browser) once you're allowed to see it.
	const counted = await loadCountableRankings(locals.supabase, params.id);
	const viewerHasRanked =
		!!locals.user && shownLists.some((l) => l.owner_id === locals.user!.id);
	// "Peek anyway" (?peek=1): show it without ranking first, after a warning in the browser
	const peeking = !viewerHasRanked && url.searchParams.get("peek") === "1";
	const revealed = viewerHasRanked || peeking;
	let verdict: Verdict | null = null;
	let verdictState: "locked" | "waiting" | "ready" = "locked";
	// Brackets: who people picked as the champion (same rule: only once you've filled it out)
	const isBracket = template.format === "bracket";
	const isBlind = template.format === "blind";
	const tally = isBracket && revealed ? championTally(counted) : [];
	const seed = template.bracket_seed as Slot[] | null;
	const bracketVerdict =
		isBracket && revealed && seed
			? {
					everyone: consensusBracket(seed, counted),
					closest:
						counted.length >= VERDICT_MIN_LISTS
							? closestMatches(seed, counted)
							: [],
					// The champion of your newest bracket
					yourPick: locals.user
						? (shownLists
								.filter((l) => l.owner_id === locals.user!.id && l.picks)
								.map((l) => champion(l.picks!))[0] ?? null)
						: null
				}
			: null;
	let blind: {
		rows: BlindVerdictRow[];
		slots: number;
		yourSlots: (string | null)[] | null;
	} | null = null;
	if (isBlind && revealed) {
		verdictState = counted.length >= VERDICT_MIN_LISTS ? "ready" : "waiting";
		if (verdictState === "ready")
			blind = {
				rows: blindVerdict(
					items.map((i) => i.id),
					counted
				),
				slots: slotCount(items.length),
				// Your newest blind ranking (lists are newest first)
				yourSlots: locals.user
					? (shownLists.find((l) => l.owner_id === locals.user!.id && l.picks)
							?.picks ?? null)
					: null
			};
	}
	// King of the hill: who ended up king, a leaderboard, and the pairs that met most often
	let koth: {
		rows: KothVerdictRow[];
		headToHead: HeadToHead[];
		yourKing: string | null;
	} | null = null;
	if (template.format === "koth" && revealed) {
		verdictState = counted.length >= VERDICT_MIN_LISTS ? "ready" : "waiting";
		if (verdictState === "ready")
			koth = {
				...kothVerdict(
					items.map((i) => i.id),
					counted.map(savedRun).filter((r): r is KothState => !!r)
				),
				// The king of your newest run (lists are newest first)
				yourKing: locals.user
					? (shownLists
							.find((l) => l.owner_id === locals.user!.id && l.picks?.length)
							?.picks?.at(-1) ?? null)
					: null
			};
	}
	if (revealed && template.format === "tier_list") {
		verdictState = counted.length >= VERDICT_MIN_LISTS ? "ready" : "waiting";
		if (verdictState === "ready") {
			verdict = computeVerdict(
				template.default_tiers,
				items.map((i) => i.id),
				counted
			);
		}
	}

	const isFavorite = locals.user
		? (
				await locals.supabase
					.from("template_favorites")
					.select("template_id")
					.eq("user_id", locals.user.id)
					.eq("template_id", params.id)
					.maybeSingle()
			).data !== null
		: false;

	return {
		template,
		items,
		isFavorite,
		lists: shownLists,
		verdict,
		verdictState,
		tally,
		bracketVerdict,
		blind,
		koth,
		// Others' rankings are blurred until then too (they can still be opened)
		viewerHasRanked,
		revealed,
		peeking,
		rankingCount: counted.length,
		minRankings: VERDICT_MIN_LISTS,
		own: await loadOwnRanking(
			locals.supabase,
			params.id,
			locals.user?.id,
			items
		)
	};
};

export const actions: Actions = {
	/** Adds the template to your favorites, or takes it out again. */
	favorite: async ({ locals, params }) => {
		if (!locals.user)
			redirect(303, `/login?redirectTo=/templates/${params.id}`);
		if (!isUuid(params.id)) error(404, "Template not found");

		const own = locals.supabase
			.from("template_favorites")
			.select("template_id")
			.eq("user_id", locals.user.id)
			.eq("template_id", params.id);
		const { data: existing } = await own.maybeSingle();

		const { error: err } = existing
			? await locals.supabase
					.from("template_favorites")
					.delete()
					.eq("user_id", locals.user.id)
					.eq("template_id", params.id)
			: await locals.supabase
					.from("template_favorites")
					.insert({ user_id: locals.user.id, template_id: params.id });
		if (err)
			return fail(500, {
				error: "Couldn’t update your favorites. Please try again."
			});
		return { favorite: !existing };
	},

	delete: async ({ locals, params }) => {
		if (!locals.user) redirect(303, "/login");
		const { items } = await loadTemplate(locals.supabase, params.id);
		const { error: err } = await locals.supabase
			.from("templates")
			.delete()
			.eq("id", params.id)
			.eq("owner_id", locals.user.id);
		if (err) return fail(500, { error: "Could not delete the template." });

		// Best effort: remove the template's images from storage
		const ownPrefix = `${locals.user.id}/`;
		const paths = items
			.flatMap((i) => [i.image_path, i.full_image_path])
			.filter((p): p is string => !!p && p.startsWith(ownPrefix));
		if (paths.length)
			await locals.supabase.storage.from(IMAGE_BUCKET).remove(paths);

		redirect(303, "/me?toast=template-deleted");
	}
};
