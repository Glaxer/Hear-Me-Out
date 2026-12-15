<script lang="ts">
	import X from "@lucide/svelte/icons/x";
	import ColorPicker from "./ColorPicker.svelte";
	import {
		MAX_TIER_LABEL,
		TIER_COLORS,
		looksUnrankable,
		newTierId
	} from "$lib/tiers";
	import type { Tier } from "$lib/types";

	/** Rename, recolour, reorder, add and remove tiers. */
	let {
		tiers = $bindable(),
		onremove,
		onunrankable
	}: {
		tiers: Tier[];
		/** Called with the removed tier's id, so the editor can send its items back. */
		onremove?: (id: string) => void;
		/** When given, a tier named like "Haven't seen" suggests the built-in row instead; called with that tier. */
		onunrankable?: (tier: Tier) => void;
	} = $props();

	/** Tiers whose suggestion was closed. */
	let dismissed = $state<string[]>([]);

	function add() {
		const color = TIER_COLORS[tiers.length % TIER_COLORS.length];
		tiers = [...tiers, { id: newTierId(), label: "New", color }];
	}

	function remove(index: number) {
		const [removed] = tiers.splice(index, 1);
		tiers = [...tiers];
		onremove?.(removed.id);
	}

	/** Grows the name field to fit its text, so long tier names can be read while editing. */
	function autosize(el: HTMLTextAreaElement, _value: string) {
		const fit = () => {
			el.style.height = "auto";
			el.style.height = `${el.scrollHeight + 2}px`; // + the 1px top and bottom border
		};
		fit();
		// Also re-fit when the field gets narrower or wider (e.g. rotating a phone)
		const observer = new ResizeObserver(fit);
		observer.observe(el);
		return { update: fit, destroy: () => observer.disconnect() };
	}

	function move(index: number, direction: -1 | 1) {
		const target = index + direction;
		if (target < 0 || target >= tiers.length) return;
		const next = [...tiers];
		[next[index], next[target]] = [next[target], next[index]];
		tiers = next;
	}
</script>

<div class="tier-controls">
	{#each tiers as tier, i (tier.id)}
		<div class="tier-control-row">
			<ColorPicker bind:value={tier.color} label={tier.label} />
			<!-- A one-line field that grows for long names; line breaks aren't allowed -->
			<textarea
				class="name"
				rows="1"
				value={tier.label}
				oninput={(e) =>
					(tier.label = e.currentTarget.value.replace(/\s*\n\s*/g, " "))}
				onkeydown={(e) => e.key === "Enter" && e.preventDefault()}
				use:autosize={tier.label}
				maxlength={MAX_TIER_LABEL}
				required
				aria-label="Name of tier {i + 1}"></textarea>
			<button
				class="icon-button"
				type="button"
				onclick={() => move(i, -1)}
				disabled={i === 0}
				aria-label="Move {tier.label} up">↑</button
			>
			<button
				class="icon-button"
				type="button"
				onclick={() => move(i, 1)}
				disabled={i === tiers.length - 1}
				aria-label="Move {tier.label} down">↓</button
			>
			<button
				class="icon-button"
				type="button"
				onclick={() => remove(i)}
				disabled={tiers.length <= 1}
				aria-label="Remove tier {tier.label}"
				><X size={16} aria-hidden="true" /></button
			>
		</div>
		{#if onunrankable && tiers.length > 1 && looksUnrankable(tier.label) && !dismissed.includes(tier.id)}
			<div class="unrankable-tip" role="status">
				<p>
					“{tier.label}” as a tier counts as the lowest score. The built-in row
					keeps those items out of the verdict.
				</p>
				<button
					type="button"
					class="btn btn-small"
					onclick={() => onunrankable(tier)}>Use the built-in row</button
				>
				<button
					type="button"
					class="icon-button close"
					aria-label="Keep it as a tier"
					onclick={() => (dismissed = [...dismissed, tier.id])}
					><X size={14} aria-hidden="true" /></button
				>
			</div>
		{/if}
	{/each}
	<button
		class="btn btn-secondary btn-small add"
		type="button"
		onclick={add}
		disabled={tiers.length >= 15}
	>
		+ Add tier
	</button>
</div>

<style>
	.tier-controls {
		display: grid;
		gap: 8px;
	}
	.tier-control-row {
		display: grid;
		grid-template-columns: 40px 1fr 32px 32px 32px;
		gap: 6px;
		align-items: center;
	}
	.name {
		min-height: 0;
		resize: none;
		overflow: hidden;
		line-height: 1.3;
	}
	.add {
		justify-self: start;
	}
	/* The ✕ sits beside the text, centred on it */
	.unrankable-tip {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 8px 6px;
		padding: 10px 6px 10px 12px;
		border: 1px solid var(--accent);
		border-radius: var(--radius-small);
		background: rgb(240 93 94 / 0.08);
	}
	.unrankable-tip p {
		grid-column: 1;
		grid-row: 1;
		margin: 0;
		font-size: 0.8125rem;
		line-height: 1.4;
	}
	.unrankable-tip .btn {
		grid-column: 1;
		grid-row: 2;
		justify-self: start;
	}
	.close {
		grid-column: 2;
		grid-row: 1;
		width: 28px;
		height: 28px;
	}
</style>
