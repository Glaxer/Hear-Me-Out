<script lang="ts">
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import TierControls from "./TierControls.svelte";
	import type { Tier } from "$lib/types";

	/**
	 * The tiers of a form. On narrow screens they fold into one row of chips with "Edit", so
	 * the items below are reached without scrolling past every tier.
	 */
	let { tiers = $bindable(), hint }: { tiers: Tier[]; hint: string } = $props();
	let open = $state(false);
	const bodyId = $props.id();
</script>

<fieldset class="field tier-fold" class:open>
	<legend class="field-label">Tiers</legend>
	<button
		type="button"
		class="toggle"
		aria-expanded={open}
		aria-controls={bodyId}
		onclick={() => (open = !open)}
	>
		<span class="chips" aria-hidden="true">
			{#each tiers as tier (tier.id)}<span
					class="chip-tier"
					style:background={tier.color}>{tier.label}</span
				>{/each}
		</span>
		<span class="edit"
			>{open ? "Done" : "Edit"}<span class="visually-hidden"> tiers</span>
			<ChevronDown size={16} aria-hidden="true" /></span
		>
	</button>
	<div class="body" id={bodyId}>
		<small>{hint}</small>
		<TierControls bind:tiers />
	</div>
</fieldset>

<style>
	.tier-fold {
		min-width: 0;
		margin: 0;
		border: none;
	}
	/* Floated, so the legend sits inside the card instead of on its top edge */
	legend {
		float: left;
		width: 100%;
		padding: 0;
		margin-bottom: 6px;
	}
	legend + * {
		clear: both;
	}
	.body {
		display: grid;
		gap: 6px;
	}
	.toggle {
		display: none;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		width: 100%;
		padding: 0;
		border: none;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		min-width: 0;
	}
	.chip-tier {
		display: grid;
		place-items: center;
		min-width: 26px;
		height: 26px;
		padding: 0 6px;
		border-radius: 6px;
		color: #17181c;
		font-size: 0.75rem;
		font-weight: 800;
		overflow: hidden;
		white-space: nowrap;
		max-width: 80px;
		text-overflow: ellipsis;
	}
	.edit {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.edit :global(svg) {
		transition: transform 0.2s ease;
	}
	.open .edit :global(svg) {
		transform: rotate(180deg);
	}
	.toggle:hover .edit {
		color: var(--ink);
	}
	@media (max-width: 860px) {
		.toggle {
			display: flex;
		}
		.tier-fold:not(.open) .body {
			display: none;
		}
		.open .body {
			margin-top: 12px;
		}
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
	@media (prefers-reduced-motion: reduce) {
		.edit :global(svg) {
			transition: none;
		}
	}
</style>
