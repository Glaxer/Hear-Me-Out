<script module lang="ts">
	import { MAX_BLIND_ITEMS } from "$lib/blind";
	import type { TemplateFormat } from "$lib/types";

	export const FORMATS: {
		value: TemplateFormat;
		label: string;
		/** Phones: the name on a small tile. */
		short: string;
		hint: string;
	}[] = [
		{
			value: "tier_list",
			label: "Tier list",
			short: "Tier list",
			hint: "Sort the items into tiers, from S to D."
		},
		{
			value: "bracket",
			label: "Tournament bracket",
			short: "Bracket",
			hint: "Items face off two at a time until one winner is left."
		},
		{
			value: "blind",
			label: "Blind ranking",
			short: "Blind",
			hint: `Items show up one at a time. Place each in a top ${MAX_BLIND_ITEMS} without knowing what’s next.`
		}
	];
</script>

<script lang="ts">
	/** The three formats as cards with a small drawing each; the chosen one has a coral border. */
	let {
		value = $bindable(),
		name = "format_choice",
		locked = false,
		onpick
	}: {
		value: TemplateFormat;
		name?: string;
		/** Editing a template: only the chosen format is shown as picked, the others are dimmed. */
		locked?: boolean;
		/** Called with the new format (the parent may also bind `value`). */
		onpick?: (format: TemplateFormat) => void;
	} = $props();

	function pick(format: TemplateFormat) {
		if (onpick) onpick(format);
		else value = format;
	}
</script>

<div class="formats" class:locked>
	{#each FORMATS as f (f.value)}
		<label class="format-option" class:chosen={value === f.value}>
			<input
				type="radio"
				{name}
				value={f.value}
				checked={value === f.value}
				disabled={locked}
				onchange={() => pick(f.value)}
			/>
			<span class="format-art" aria-hidden="true">
				{#if f.value === "bracket"}
					<svg viewBox="0 0 64 40" fill="none" stroke-width="3"
						><path
							d="M2 4h14v10H2M2 26h14v10H2M16 9h10v22H16M26 20h14"
							stroke="var(--surface-3)"
						/><path d="M40 20h10" stroke="var(--accent)" /></svg
					>
				{:else if f.value === "blind"}
					<span class="art-blind"
						><span class="q">?</span><span class="slots"
							><span></span><span></span><span></span></span
						></span
					>
				{:else}
					<span class="art-tiers"
						>{#each [["var(--tier-s)", 3], ["var(--tier-a)", 2], ["var(--tier-b)", 1]] as const as [c, n], r (r)}<span
								class="art-row"
								><span style:background={c}
								></span>{#each Array(n) as _, i (i)}<span></span>{/each}</span
							>{/each}</span
					>
				{/if}
			</span>
			<span class="format-text">
				<strong
					><span class="long">{f.label}</span><span class="short"
						>{f.short}</span
					></strong
				>
				<span class="muted hint">{f.hint}</span>
			</span>
		</label>
	{/each}
</div>
<p class="muted chosen-hint">
	{FORMATS.find((f) => f.value === value)?.hint}
</p>

<style>
	.formats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
	}
	.format-option {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 8px 8px 12px;
		border: 2px solid var(--line);
		border-radius: 12px;
		background: var(--surface-deep);
		cursor: pointer;
		transition: border-color 0.12s ease;
	}
	.format-option:hover {
		border-color: var(--surface-3);
	}
	.format-option.chosen {
		border-color: var(--accent);
	}
	.format-option input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.format-option:has(input:focus-visible) {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.format-art {
		display: grid;
		place-items: center;
		height: 56px;
		border-radius: 8px;
		background: var(--bg);
	}
	.format-art svg {
		width: 64px;
		height: 40px;
	}
	.art-tiers,
	.art-row {
		display: flex;
		gap: 3px;
	}
	.art-tiers {
		flex-direction: column;
	}
	.art-row span {
		width: 10px;
		height: 10px;
		border-radius: 2px;
		background: var(--surface-3);
	}
	.art-row span:first-child {
		width: 14px;
	}
	.art-blind {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.q {
		display: grid;
		place-items: center;
		width: 22px;
		height: 26px;
		border-radius: 5px;
		background: var(--surface-3);
		font-weight: 800;
		font-size: 0.8125rem;
	}
	.slots {
		display: grid;
		gap: 2px;
	}
	.slots span {
		width: 26px;
		height: 8px;
		border-radius: 2px;
		border: 1px dashed #4a4b52;
	}
	.format-text {
		display: grid;
		gap: 2px;
		padding: 0 4px;
	}
	.format-text .muted {
		font-size: 0.8125rem;
		line-height: 1.35;
	}
	.short,
	.chosen-hint {
		display: none;
	}
	/* Phones: three small tiles in a row, and the chosen format's hint under them */
	@media (max-width: 560px) {
		.format-option {
			padding: 6px 6px 10px;
		}
		.format-text {
			text-align: center;
		}
		.long,
		.format-text .hint {
			display: none;
		}
		.short {
			display: inline;
		}
		.chosen-hint {
			display: block;
			margin: 8px 0 0;
			font-size: 0.875rem;
		}
	}
	.locked .format-option {
		cursor: default;
	}
	.locked .format-option:not(.chosen) {
		opacity: 0.4;
	}
	.locked .format-option:not(.chosen):hover {
		border-color: var(--line);
	}
</style>
