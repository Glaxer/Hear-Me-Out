<script lang="ts">
	import Crown from "@lucide/svelte/icons/crown";
	import Trophy from "@lucide/svelte/icons/trophy";
	import { champion } from "$lib/bracket";
	import { formatChip } from "$lib/formats";
	import { imageUrl } from "$lib/images";
	import { visibilityChip } from "$lib/visibility";
	import type { MyList, TemplateItem } from "$lib/types";

	/** One of your tier lists as a card, with a small preview that fits its format. */
	let { list }: { list: MyList } = $props();

	const dateFormat = new Intl.DateTimeFormat("en-GB", {
		day: "numeric",
		month: "short"
	});

	const format = $derived(list.templates?.format ?? "tier_list");
	const items = $derived(list.templates?.template_items ?? []);
	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const chip = $derived(visibilityChip(list.visibility));

	const tierRows = $derived(
		list.tiers
			.map((tier) => ({
				tier,
				items: (list.placements[tier.id] ?? [])
					.map((id) => byId.get(id))
					.filter((i): i is TemplateItem => !!i)
			}))
			.filter((row) => row.items.length)
			.slice(0, 3)
	);
	const winner = $derived(
		format === "bracket" && list.picks
			? byId.get(champion(list.picks) ?? "")
			: format === "koth" && list.picks?.length
				? byId.get(list.picks[list.picks.length - 1] ?? "")
				: undefined
	);
	const blindTop = $derived(
		format === "blind"
			? (list.picks ?? [])
					.slice(0, 3)
					.map((id) => (id ? byId.get(id) : undefined))
			: []
	);
</script>

{#snippet pic(item: TemplateItem | undefined, size: string)}
	{@const src = item ? imageUrl(item.image_path) : null}
	<span class="pic {size}"
		>{#if src}<img {src} alt="" loading="lazy" />{:else if item}<span
				class="text">{item.label}</span
			>{/if}</span
	>
{/snippet}

<a class="list-card" href="/lists/{list.id}">
	<span class="preview" aria-hidden="true">
		{#if format === "bracket" || format === "koth"}
			<span class="champion">
				{#if winner}
					<span class="champion-pic">
						{@render pic(winner, "big")}
						<span class="trophy"
							>{#if format === "koth"}<Crown
									size={12}
									strokeWidth={2.5}
								/>{:else}<Trophy size={12} strokeWidth={2.5} />{/if}</span
						>
					</span>
					<strong>{winner.label}</strong>
				{/if}
			</span>
		{:else if format === "blind"}
			<span class="blind">
				{#each blindTop as item, i (i)}
					<span class="blind-pic">
						{@render pic(item, "fill")}
						<span class="corner-badge number">{i + 1}</span>
					</span>
				{/each}
			</span>
		{:else}
			<span class="tiers">
				{#each tierRows as row (row.tier.id)}
					<span class="tier-row">
						<span class="label" style:background={row.tier.color}
							>{row.tier.label.slice(0, 2)}</span
						>
						{#each row.items.slice(0, 5) as item (item.id)}
							{@render pic(item, "small")}
						{/each}
					</span>
				{/each}
			</span>
		{/if}
	</span>
	<span class="title">{list.title}</span>
	<span class="meta"
		>{formatChip(format) ?? "Tier list"} · Updated {dateFormat.format(
			new Date(list.updated_at)
		)}
		{#if chip}<span class="chip">{chip}</span>{/if}</span
	>
</a>

<style>
	.list-card {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 10px;
		min-width: 0;
		padding: 12px;
		border-radius: var(--radius);
		background: var(--surface);
		text-decoration: none;
		transition: background-color 0.12s ease;
	}
	.list-card:hover {
		background: var(--surface-2);
	}
	.preview {
		display: block;
		height: 84px;
		min-width: 0;
		overflow: hidden;
	}
	.pic {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		overflow: hidden;
		background: var(--badge);
	}
	.pic img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.text {
		padding: 1px;
		font-size: 0.5rem;
		font-weight: 700;
		line-height: 1.1;
		text-align: center;
		overflow: hidden;
	}
	.pic.small {
		width: 100%;
		aspect-ratio: 1;
		border-radius: 5px;
	}
	.pic.big {
		width: 56px;
		height: 56px;
		border-radius: var(--radius-small);
		box-shadow: 0 0 0 3px var(--accent);
	}
	.pic.fill {
		width: 100%;
		aspect-ratio: 1;
		max-height: 84px;
		border-radius: 8px;
	}
	.tiers {
		display: grid;
		gap: 3px;
	}
	/* Pictures shrink to fit narrow cards instead of running past the edge */
	.tier-row {
		display: grid;
		grid-template-columns: 26px repeat(5, minmax(0, 26px));
		align-items: center;
		gap: 3px;
	}
	.label {
		display: grid;
		place-items: center;
		flex: none;
		width: 26px;
		height: 26px;
		border-radius: 5px;
		color: #14161c;
		font-size: 0.6875rem;
		font-weight: 800;
	}
	.champion {
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		height: 100%;
		border-radius: var(--radius-small);
		background: radial-gradient(
			circle at 50% 40%,
			rgb(240 93 94 / 0.22),
			transparent 65%
		);
	}
	.champion-pic {
		position: relative;
	}
	.trophy {
		position: absolute;
		left: 50%;
		bottom: -10px;
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		border: 2px solid var(--surface);
		background: var(--accent);
		color: var(--accent-ink);
		transform: translateX(-50%);
	}
	.champion strong {
		max-width: 100%;
		margin-top: 6px;
		font-size: 0.8125rem;
		line-height: 1.2;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.blind {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 78px));
		gap: 10px;
		align-items: end;
		height: 100%;
		padding-left: 6px;
	}
	.blind-pic {
		position: relative;
	}
	.blind-pic .corner-badge {
		border-color: var(--surface);
	}
	.title {
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
		margin-top: -8px;
		color: var(--ink-soft);
		font-size: 0.8125rem;
	}
</style>
