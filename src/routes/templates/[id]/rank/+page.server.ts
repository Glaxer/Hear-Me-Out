import { error, fail, redirect } from "@sveltejs/kit";
import {
	readBlindForm,
	readBracketForm,
	readKothForm,
	readListForm
} from "$lib/server/listForm";
import { formatNoun } from "$lib/formats";
import {
	isUuid,
	loadCountableRankings,
	loadOwnRanking,
	loadTemplate
} from "$lib/server/data";
import { overallRanks, savedRun, type KothState } from "$lib/koth";
import { needsUsername } from "$lib/server/auth";
import type { Actions, PageServerLoad } from "./$types";

/** Anyone can rank; saving needs an account. */
export const load: PageServerLoad = async ({ locals, params }) => {
	if (!isUuid(params.id)) error(404, "Template not found");
	const loaded = await loadTemplate(locals.supabase, params.id);
	// One ranking per person: a tier list or bracket you've made is edited, not made again
	const own = await loadOwnRanking(
		locals.supabase,
		params.id,
		locals.user?.id,
		loaded.items
	);
	if (
		own &&
		(loaded.template.format === "tier_list" ||
			loaded.template.format === "bracket")
	)
		redirect(303, `/lists/${own.id}/edit`);
	// King of the hill: where every item stands on everyone's leaderboard, for the hottest
	// takes at the end. Only the places leave the server, not anyone's runs.
	const kothRanks =
		loaded.template.format === "koth"
			? overallRanks(
					loaded.items.map((i) => i.id),
					(await loadCountableRankings(locals.supabase, params.id))
						.map(savedRun)
						.filter((r): r is KothState => !!r)
				)
			: null;
	return { ...loaded, kothRanks, own };
};

export const actions: Actions = {
	default: async ({ request, locals, params }) => {
		// Coming back here after logging in restores the draft and saves it (?resume=1)
		const back = `/templates/${params.id}/rank?resume=1`;

		const user = locals.user;
		if (!user) redirect(303, `/login?redirectTo=${encodeURIComponent(back)}`);
		if (await needsUsername(locals.supabase, user.id)) {
			redirect(303, `/welcome?next=${encodeURIComponent(back)}`);
		}

		const { template, items } = await loadTemplate(locals.supabase, params.id);
		const form = await request.formData();
		const result =
			template.format === "bracket"
				? readBracketForm(form, template.bracket_seed)
				: template.format === "blind"
					? readBlindForm(form, items)
					: template.format === "koth"
						? readKothForm(form, items)
						: readListForm(form, items);
		if (!result.ok) return fail(400, { error: result.error });

		// Playing again replaces your ranking (same link), so nobody counts twice in the verdict
		const { data: existing } = await locals.supabase
			.from("tier_lists")
			.select("id")
			.eq("template_id", params.id)
			.eq("owner_id", user.id)
			.limit(1)
			.maybeSingle();
		const { data, error: err } = existing
			? await locals.supabase
					.from("tier_lists")
					.update({ ...result.value, created_at: new Date().toISOString() })
					.eq("id", existing.id)
					.select("id")
					.single()
			: await locals.supabase
					.from("tier_lists")
					.insert({
						...result.value,
						template_id: params.id,
						owner_id: user.id
					})
					.select("id")
					.single();

		if (err || !data)
			return fail(500, {
				error: `Could not save your ${formatNoun(template.format)}. Please try again.`
			});
		redirect(303, `/lists/${data.id}?saved=1`);
	}
};
