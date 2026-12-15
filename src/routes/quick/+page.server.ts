import { fail, redirect } from "@sveltejs/kit";
import { needsUsername } from "$lib/server/auth";
import { parsePicks, seedMatchesItems, type Slot } from "$lib/bracket";
import { parseBlindSlots } from "$lib/blind";
import { parseKothRun } from "$lib/koth";
import { formatNoun } from "$lib/formats";
import { readTemplateForm } from "$lib/server/templateForm";
import { parsePlacements } from "$lib/tiers";
import { templateTitleFrom } from "$lib/quickTemplate";
import { blockedItemPictures, blockedMessage } from "$lib/server/imageCheck";
import { IMAGE_BUCKET } from "$lib/images";
import type { Actions } from "./$types";

/**
 * Quick tier lists, brackets and blind rankings are made in the browser. Saving one creates a
 * link-only template (so it doesn't show up in browse) with the items, plus the ranking itself.
 * "Make it a template" saves the same, but as a normal public template with a public ranking.
 */
export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const makeTemplate = form.get("make_template") === "1";
		// Coming back after logging in restores the draft and saves it, with the same button
		const resume = `/quick?resume=${makeTemplate ? "template" : "1"}`;
		const user = locals.user;
		if (!user) redirect(303, `/login?redirectTo=${encodeURIComponent(resume)}`);
		if (await needsUsername(locals.supabase, user.id)) {
			redirect(303, `/welcome?next=${encodeURIComponent(resume)}`);
		}

		form.set("visibility", "unlisted");
		form.set("category", "Other");
		form.set("description", "");

		// Checked here first: the template form would ask for a "template" title
		const formTitle = String(form.get("title") ?? "").trim();
		if (!formTitle || formTitle.length > 100) {
			const rawFormat = form.get("format");
			const noun = formatNoun(
				rawFormat === "bracket" || rawFormat === "blind" || rawFormat === "koth"
					? rawFormat
					: null
			);
			return fail(400, {
				error: `Give your ${noun} a title (max 100 characters).`
			});
		}

		const result = readTemplateForm(form, user.id);
		if (!result.ok) return fail(400, { error: result.error });
		const { title, tiers, unrankableLabel, items, format, bracketOrder } =
			result.value;
		const blocked = await blockedItemPictures(
			locals.supabase,
			IMAGE_BUCKET,
			items
		);
		if (blocked.length)
			return fail(400, {
				error: blockedMessage(blocked.map((i) => items[i].label)),
				blocked
			});
		const isBracket = format === "bracket";
		const isBlind = format === "blind";
		const isKoth = format === "koth";
		const noTiers = isBracket || isBlind || isKoth;
		const listVisibility = makeTemplate
			? "public"
			: form.get("list_visibility") === "private"
				? "private"
				: "unlisted";
		let templateTitle = title;
		if (makeTemplate) {
			const { data: profile } = await locals.supabase
				.from("profiles")
				.select("username")
				.eq("id", user.id)
				.maybeSingle();
			templateTitle = templateTitleFrom(title, profile?.username);
		}

		// Placements arrive with the browser's item keys; they're swapped for the new ids below
		const keys = form.getAll("item_key").map((k) => String(k));
		if (keys.length !== items.length)
			return fail(400, {
				error: "Something went wrong reading your items. Please try again."
			});
		// Tier list: placements. Bracket: the first round and the picks made in the browser.
		const byKey = noTiers
			? {}
			: parsePlacements(form.get("placements"), tiers, new Set(keys));
		// Blind ranking: the filled top list, with item keys
		const blindKeys = isBlind ? parseBlindSlots(form.get("picks"), keys) : null;
		if (isBlind && !blindKeys)
			return fail(400, { error: "Fill every spot first." });
		// King of the hill: the order the items came in and every match's winner, with item keys
		const kothKeys = isKoth
			? parseKothRun(form.get("run_order"), form.get("picks"), keys)
			: null;
		if (isKoth && !kothKeys)
			return fail(400, { error: "Pick a winner in every match first." });
		let seedKeys: Slot[] | null = null;
		let picksKeys: string[] | null = null;
		if (isBracket) {
			try {
				seedKeys = JSON.parse(String(form.get("bracket_seed") ?? "null"));
			} catch {
				seedKeys = null;
			}
			if (!seedMatchesItems(seedKeys, keys))
				return fail(400, {
					error: "Something went wrong reading your bracket. Please try again."
				});
			picksKeys = parsePicks(form.get("picks"), seedKeys!);
			if (!picksKeys)
				return fail(400, { error: "Pick a winner in every match first." });
		}
		if (!byKey)
			return fail(400, {
				error: "Something went wrong reading your ranking. Please try again."
			});

		const { data: template, error } = await locals.supabase
			.from("templates")
			.insert({
				owner_id: user.id,
				title: templateTitle,
				description: "",
				category: "Other",
				visibility: makeTemplate ? "public" : "unlisted",
				// Kept out of "My templates": the ranking is what the user made
				is_quick: !makeTemplate,
				format,
				bracket_order: bracketOrder,
				default_tiers: tiers,
				unrankable_label: unrankableLabel
			})
			.select("id")
			.single();
		if (error || !template)
			return fail(500, {
				error: `Could not save your ${formatNoun(format)}. Please try again.`
			});

		const { data: inserted, error: itemsError } = await locals.supabase
			.from("template_items")
			.insert(
				items.map(({ label, image_path, full_image_path, position }) => ({
					template_id: template.id,
					label,
					image_path,
					full_image_path,
					position
				}))
			)
			.select("id, position");

		if (itemsError || !inserted || inserted.length !== items.length) {
			await locals.supabase.from("templates").delete().eq("id", template.id);
			return fail(500, {
				error: "Could not save your items. Please try again."
			});
		}

		const idOf = new Map(
			inserted.map((row) => [keys[row.position], row.id as string])
		);
		const toId = (k: string | null) => (k ? (idOf.get(k) ?? null) : null);
		if (isBracket) {
			const { error: seedError } = await locals.supabase
				.from("templates")
				.update({ bracket_seed: seedKeys!.map(toId) })
				.eq("id", template.id);
			if (seedError) {
				await locals.supabase.from("templates").delete().eq("id", template.id);
				return fail(500, {
					error: "Could not save your bracket. Please try again."
				});
			}
		}
		const placements = Object.fromEntries(
			Object.entries(byKey).map(([tierId, ids]) => [
				tierId,
				ids.map((k) => idOf.get(k)!).filter(Boolean)
			])
		);

		const { data: list, error: listError } = await locals.supabase
			.from("tier_lists")
			.insert({
				template_id: template.id,
				owner_id: user.id,
				title,
				tiers: noTiers ? [] : tiers,
				placements: noTiers ? {} : placements,
				picks: isBracket
					? picksKeys!.map(toId)
					: isBlind
						? blindKeys!.map(toId)
						: isKoth
							? kothKeys!.winners.map(toId)
							: null,
				run_order: isKoth ? kothKeys!.order.map(toId) : null,
				visibility: listVisibility
			})
			.select("id")
			.single();

		if (listError || !list) {
			await locals.supabase.from("templates").delete().eq("id", template.id);
			return fail(500, {
				error: `Could not save your ${formatNoun(format)}. Please try again.`
			});
		}

		redirect(303, `/lists/${list.id}?${makeTemplate ? "made" : "saved"}=1`);
	}
};
