import { error, fail, redirect } from "@sveltejs/kit";
import {
	hasRanked,
	isUuid,
	loadCountableRankings,
	loadTemplate,
	loadTierList
} from "$lib/server/data";
import { computeHotTakes, type HotTake } from "$lib/verdict";
import {
	kothHotTakes,
	MIN_OTHER_RUNS,
	overallRanks,
	savedRun,
	type KothState,
	type KothTake
} from "$lib/koth";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!isUuid(params.id)) error(404, "Tier list not found");
	const list = await loadTierList(locals.supabase, params.id);
	const { template, items } = await loadTemplate(
		locals.supabase,
		list.template_id
	);

	// Hottest takes reveal what everyone else thinks, so (like the verdict) they're only
	// calculated for people who've ranked this template themselves.
	const isOwner = locals.user?.id === list.owner_id;
	const canSee =
		isOwner || (await hasRanked(locals.supabase, template.id, locals.user?.id));
	let hotTakes: HotTake[] | null = null;
	let hotTakesState: "locked" | "not-enough" | "ready" = "locked";
	// Hot takes compare tiers, so brackets and blind rankings don't have them
	if (canSee && template.format === "tier_list") {
		const others = (
			await loadCountableRankings(locals.supabase, template.id)
		).filter((l) => l.id !== list.id);
		if (others.length >= 2) {
			hotTakes = computeHotTakes(list, others, template.default_tiers);
			hotTakesState = "ready";
		} else {
			hotTakesState = "not-enough";
		}
	}

	// King of the hill: the matches other runs decided the other way most often
	let kothTakes: KothTake[] = [];
	const run = template.format === "koth" ? savedRun(list) : null;
	if (canSee && run) {
		// Compared with everyone else's leaderboard, so this run doesn't count itself
		const others = overallRanks(
			items.map((i) => i.id),
			(await loadCountableRankings(locals.supabase, template.id))
				.filter((l) => l.id !== list.id)
				.map(savedRun)
				.filter((r): r is KothState => !!r)
		);
		const enough = others.runs >= MIN_OTHER_RUNS;
		hotTakesState = enough ? "ready" : "not-enough";
		kothTakes = enough ? kothHotTakes(run, others) : [];
	}

	// The same count as the template page: public and link-only lists. (template.list_count
	// only counts public ones, for sorting by popularity, so it says 0 for quick lists.)
	const { count: rankingCount } = await locals.supabase
		.from("tier_lists")
		.select("id", { count: "exact", head: true })
		.eq("template_id", template.id)
		.in("visibility", ["public", "unlisted"]);

	return {
		rankingCount: rankingCount ?? 0,
		list,
		template,
		items,
		hotTakes,
		hotTakesState,
		kothTakes,
		isOwner
	};
};

export const actions: Actions = {
	delete: async ({ locals, params }) => {
		if (!locals.user) redirect(303, "/login");
		const list = await loadTierList(locals.supabase, params.id);
		const { error: err } = await locals.supabase
			.from("tier_lists")
			.delete()
			.eq("id", params.id)
			.eq("owner_id", locals.user.id);
		if (err) return fail(500, { error: "Could not delete the tier list." });
		redirect(303, `/templates/${list.template_id}?toast=list-deleted`);
	}
};
