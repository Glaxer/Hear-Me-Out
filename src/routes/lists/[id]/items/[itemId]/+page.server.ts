import { error } from "@sveltejs/kit";
import { isUuid, loadTemplate, loadTierList } from "$lib/server/data";
import { unrankedIds } from "$lib/tiers";
import { champion, matches, roundName, type Slot } from "$lib/bracket";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!isUuid(params.id) || !isUuid(params.itemId)) error(404, "Not found");

	const list = await loadTierList(locals.supabase, params.id);
	const { template, items } = await loadTemplate(
		locals.supabase,
		list.template_id
	);
	const item = items.find((i) => i.id === params.itemId);
	if (!item) error(404, "This item isn’t in the template any more");

	const ids = items.map((i) => i.id);
	const picks = (list.picks ?? []) as (string | null)[];
	const seed = template.bracket_seed as Slot[] | null;
	let order: string[];
	/** Where the item ended up, for brackets and blind rankings ("#3", "Champion"). */
	let place: string | null = null;
	if (template.format === "blind") {
		// Browse from #1 down
		order = [
			...picks.filter((id): id is string => !!id && ids.includes(id)),
			...ids.filter((id) => !picks.includes(id))
		];
		const spot = picks.indexOf(params.itemId);
		place = spot >= 0 ? `#${spot + 1}` : null;
	} else if (template.format === "koth") {
		// Browse from the king back through the order the items came in
		const runOrder = ((list.run_order ?? []) as string[]).filter((id) =>
			ids.includes(id)
		);
		const king = picks.at(-1) ?? null;
		order = [
			...(king ? [king] : []),
			...runOrder.filter((id) => id !== king),
			...ids.filter((id) => !runOrder.includes(id) && id !== king)
		];
		place = params.itemId === king ? "King of the hill" : null;
	} else if (template.format === "bracket" && seed) {
		// Browse from the champion down to the first-round exits
		const all = matches(seed, picks);
		const winner = champion(picks);
		const outIn = new Map<string, number>();
		for (const m of all)
			if (m.winner && !m.bye)
				for (const id of [m.a, m.b])
					if (id && id !== m.winner) outIn.set(id, m.round);
		const reached = (id: string) =>
			id === winner ? Infinity : (outIn.get(id) ?? -1);
		order = [...ids].sort((x, y) => reached(y) - reached(x));
		const round = outIn.get(params.itemId);
		place =
			params.itemId === winner
				? "Champion"
				: round !== undefined
					? `Out in the ${roundName(seed.length, round).toLowerCase()}`
					: null;
	} else {
		// Tier by tier, then the unranked items
		const ranked = list.tiers.flatMap((t) => list.placements[t.id] ?? []);
		order = [...ranked, ...unrankedIds(ids, list.placements)];
	}
	order = order.filter((id) => ids.includes(id));
	const index = order.indexOf(item.id);
	const tier =
		list.tiers.find((t) => list.placements[t.id]?.includes(item.id)) ?? null;

	return {
		list: {
			id: list.id,
			title: list.title,
			owner: list.profiles?.username ?? null
		},
		template: {
			id: template.id,
			title: template.title,
			owner_id: template.owner_id
		},
		item,
		tier,
		place,
		position: { index, total: order.length },
		prevId: index > 0 ? order[index - 1] : null,
		nextId: index < order.length - 1 ? order[index + 1] : null
	};
};
