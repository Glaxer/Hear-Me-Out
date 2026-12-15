<script lang="ts">
	import ItemTile from "./ItemTile.svelte";
	import TierLabel from "./TierLabel.svelte";
	import UnrankableLabel from "./UnrankableLabel.svelte";
	import { UNRANKABLE, unrankedIds } from "$lib/tiers";
	import { tooltip } from "$lib/tooltip";
	import type { Placements, TemplateItem, Tier } from "$lib/types";

	let {
		tiers,
		placements,
		items,
		showUnranked = false,
		compact = false,
		large = false,
		itemHref,
		itemTooltip,
		onItemSelect,
		selectedId = null,
		unrankableLabel = null
	}: {
		tiers: Tier[];
		placements: Placements;
		items: TemplateItem[];
		showUnranked?: boolean;
		compact?: boolean;
		/** Bigger pictures on wide screens; on phones the pictures show without their name. */
		large?: boolean;
		/** When given, each item links to its full-size view. */
		itemHref?: (itemId: string) => string;
		/** Tooltip text per item (defaults to the item's name). */
		itemTooltip?: (itemId: string) => string;
		/** When given, items are buttons that call this instead of links. */
		onItemSelect?: (itemId: string) => void;
		selectedId?: string | null;
		/** Shows the items put in the "can't rank" row under the tiers, under this name. */
		unrankableLabel?: string | null;
	} = $props();

	const unrankable = $derived(
		unrankableLabel ? (placements[UNRANKABLE] ?? []) : []
	);

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const unranked = $derived(
		unrankedIds(
			items.map((i) => i.id),
			placements
		)
	);
</script>

{#snippet tile(id: string)}
	{@const item = byId.get(id)}
	{#if item}
		{@const tip = itemTooltip ? itemTooltip(id) : item.label}
		{#if onItemSelect && !compact}
			<button
				type="button"
				class="item-tile linked"
				class:selected={selectedId === id}
				aria-pressed={selectedId === id}
				aria-label={tip}
				use:tooltip={tip}
				onclick={() => onItemSelect(id)}
			>
				<ItemTile {item} />
			</button>
		{:else if itemHref && !compact}
			<a
				class="item-tile linked"
				href={itemHref(id)}
				use:tooltip={tip}
				aria-label="{item.label}: view full size"
			>
				<ItemTile {item} />
			</a>
		{:else}
			<div class="item-tile" use:tooltip={compact ? "" : item.label}>
				<ItemTile {item} />
			</div>
		{/if}
	{/if}
{/snippet}

<div class="tier-board" class:compact class:large>
	{#each tiers as tier (tier.id)}
		<div class="tier-row">
			<TierLabel {tier} {compact} />
			<div class="tier-items">
				{#each placements[tier.id] ?? [] as id (id)}
					{@render tile(id)}
				{/each}
			</div>
		</div>
	{/each}
</div>

{#if unrankable.length}
	<div class="unrankable-row" class:compact class:large>
		<UnrankableLabel label={unrankableLabel ?? ""} {compact} />
		<div class="tier-items muted-items">
			{#each unrankable as id (id)}
				{@render tile(id)}
			{/each}
		</div>
	</div>
{/if}

{#if showUnranked && unranked.length > 0}
	<div class="unranked">
		<h3>Not ranked</h3>
		<div class="tier-items">
			{#each unranked as id (id)}
				{@render tile(id)}
			{/each}
		</div>
	</div>
{/if}

<style>
	.tier-board {
		display: grid;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		overflow: hidden;
		background: var(--surface);
	}
	.tier-row {
		display: grid;
		grid-template-columns: 104px 1fr;
		min-height: 88px;
		border-bottom: 1px solid var(--line);
	}
	.tier-row:last-child {
		border-bottom: none;
	}
	.tier-items {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		padding: 4px;
		align-content: flex-start;
	}
	.unranked {
		margin-top: 20px;
	}
	.unrankable-row {
		display: grid;
		grid-template-columns: 104px 1fr;
		gap: 4px;
		margin-top: 8px;
		padding: 4px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface-deep);
	}
	.unrankable-row .tier-items {
		padding: 0;
	}
	.muted-items :global(.item-tile) {
		filter: grayscale(0.6);
		opacity: 0.8;
	}
	.compact.unrankable-row {
		grid-template-columns: 52px 1fr;
		margin-top: 4px;
		padding: 2px;
	}
	.linked {
		color: inherit;
		font: inherit;
		font-size: 0.75rem;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
		transition: transform 0.12s ease;
	}
	.linked.selected {
		outline: 3px solid var(--focus);
		outline-offset: 1px;
	}
	.linked:hover {
		transform: translateY(-2px);
		outline: 2px solid var(--ink);
		outline-offset: 1px;
	}

	.compact .tier-row {
		grid-template-columns: 52px 1fr;
		min-height: 36px;
	}
	.compact .tier-items {
		gap: 2px;
		padding: 2px;
	}
	.compact :global(.item-tile) {
		width: 32px;
		height: 32px;
		font-size: 0.5rem;
		padding: 1px;
	}
	.compact :global(.item-caption) {
		display: none;
	}

	.large .tier-row {
		min-height: 96px;
	}
	.large :global(.item-tile) {
		width: 88px;
		height: 88px;
	}

	@media (max-width: 560px) {
		.large :global(.item-tile) {
			width: 64px;
			height: 64px;
		}
		.large :global(.item-caption) {
			display: none;
		}
		.large .tier-row {
			min-height: 72px;
		}
		.tier-row {
			grid-template-columns: 76px 1fr;
			min-height: 72px;
		}
		.compact .tier-row {
			grid-template-columns: 52px 1fr;
		}
		.unrankable-row {
			grid-template-columns: 72px 1fr;
		}
		.compact.unrankable-row {
			grid-template-columns: 52px 1fr;
		}
	}
</style>
