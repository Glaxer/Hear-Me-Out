<script lang="ts">
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import EyeOff from "@lucide/svelte/icons/eye-off";
	import Pencil from "@lucide/svelte/icons/pencil";
	import TierControls from "./TierControls.svelte";
	import { MAX_UNRANKABLE_LABEL } from "$lib/tiers";
	import type { Tier } from "$lib/types";

	/**
	 * The tiers of a form. On narrow screens they fold into one row of chips with "Edit", so
	 * the items below are reached without scrolling past every tier.
	 */
	let {
		tiers = $bindable(),
		hint,
		unrankableLabel = $bindable()
	}: {
		tiers: Tier[];
		hint: string;
		/** Tier lists: the name of the row for items people can't rank (left out: no row). */
		unrankableLabel?: string;
	} = $props();

	/** A "Haven't seen" tier becomes the row's name instead. */
	function useRow(tier: Tier) {
		tiers = tiers.filter((t) => t.id !== tier.id);
		unrankableLabel = tier.label;
	}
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
				>{/each}{#if unrankableLabel !== undefined}<span
					class="chip-tier chip-unrankable">{unrankableLabel}</span
				>{/if}
		</span>
		<span class="edit"
			>{open ? "Done" : "Edit"}<span class="visually-hidden"> tiers</span>
			<ChevronDown size={16} aria-hidden="true" /></span
		>
	</button>
	<div class="body" id={bodyId}>
		<small>{hint}</small>
		<TierControls
			bind:tiers
			onunrankable={unrankableLabel !== undefined ? useRow : undefined}
		/>
		{#if unrankableLabel !== undefined}
			<div class="unrankable">
				<span class="unrankable-icon" aria-hidden="true"
					><EyeOff size={18} /></span
				>
				<label class="unrankable-name">
					<span class="visually-hidden"
						>Name of the row for items people can’t rank</span
					>
					<input
						type="text"
						bind:value={unrankableLabel}
						maxlength={MAX_UNRANKABLE_LABEL}
						placeholder="Unrankable"
					/>
					<Pencil size={14} aria-hidden="true" />
				</label>
			</div>
			<small
				>For items people can’t rank. They don’t count in the verdict. Rename it
				to fit, e.g. “Haven’t seen”.</small
			>
		{/if}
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
	.unrankable {
		display: grid;
		grid-template-columns: 40px 1fr;
		gap: 6px;
		align-items: center;
		margin-top: 10px;
		padding-top: 12px;
		border-top: 1px solid var(--line);
	}
	.unrankable-icon {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		box-sizing: border-box;
		border: 2px dashed var(--surface-3);
		border-radius: var(--radius-small);
		color: var(--ink-soft);
	}
	.unrankable-name {
		position: relative;
		display: block;
		margin-right: 114px;
	}
	.unrankable-name input {
		width: 100%;
		box-sizing: border-box;
		padding-right: 32px;
		border-style: dashed;
	}
	.unrankable-name :global(svg) {
		position: absolute;
		top: 50%;
		right: 12px;
		transform: translateY(-50%);
		color: var(--ink-soft);
		pointer-events: none;
	}
	.chip-tier.chip-unrankable {
		border: 1px dashed var(--ink-soft);
		background: transparent;
		color: var(--ink-soft);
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
