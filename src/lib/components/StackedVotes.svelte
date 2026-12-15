<script lang="ts">
	import type { Tier } from "$lib/types";

	/** One thin bar split into tier-coloured parts: a quick picture of how votes are spread. Hovering a part shows its count. */
	let {
		tiers,
		distribution,
		height = 8
	}: { tiers: Tier[]; distribution: number[]; height?: number } = $props();
	const total = $derived(distribution.reduce((a, b) => a + b, 0) || 1);
</script>

<div class="stacked" style:height="{height}px" aria-hidden="true">
	{#each tiers as tier, i (tier.id)}
		{#if distribution[i] > 0}
			<span
				data-tip="{distribution[i]} {tier.label}"
				style:flex-grow={distribution[i] / total}
				style:background={tier.color}
			></span>
		{/if}
	{/each}
</div>

<style>
	.stacked {
		display: flex;
		gap: 2px;
	}
	.stacked span {
		position: relative;
		flex-basis: 0;
		min-width: 6px;
	}
	.stacked span:first-child {
		border-radius: 4px 0 0 4px;
	}
	.stacked span:last-child {
		border-radius: 0 4px 4px 0;
	}
	.stacked span:only-child {
		border-radius: 4px;
	}
	.stacked span:hover {
		filter: brightness(1.12);
	}
	.stacked span:hover::after {
		content: attr(data-tip);
		position: absolute;
		left: 50%;
		bottom: calc(100% + 6px);
		z-index: 2;
		padding: 4px 8px;
		border-radius: 6px;
		background: var(--ink);
		color: var(--bg);
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.3;
		white-space: nowrap;
		pointer-events: none;
		transform: translateX(-50%);
	}
</style>
