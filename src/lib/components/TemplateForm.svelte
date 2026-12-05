<script lang="ts">
	import { enhance } from "$app/forms";
	import ItemsEditor from "./ItemsEditor.svelte";
	import ItemTile from "./ItemTile.svelte";
	import { byeCount, MAX_BRACKET_ITEMS, type BracketOrder } from "$lib/bracket";
	import { MAX_BLIND_ITEMS, MIN_BLIND_ITEMS } from "$lib/blind";
	import TierControls from "./TierControls.svelte";
	import { showError, toastFailure } from "$lib/formErrors.svelte";
	import { appendItemsToForm, MAX_ITEMS, type EditableItem } from "$lib/items";
	import { CATEGORIES } from "$lib/tiers";
	import { TEMPLATE_VISIBILITY } from "$lib/visibility";
	import type { TemplateFormat, TemplateVisibility, Tier } from "$lib/types";

	/**
	 * Format, title, description, category, default tiers (tier lists) or bracket order
	 * (brackets), and items. Shared by "New" and "Edit template".
	 * `formatLocked`: the format can only be picked when making a template.
	 * `itemsLocked`: a bracket someone has filled out; its items can't change any more.
	 */
	let {
		userId,
		initial,
		submitLabel,
		cancelHref,
		formatLocked = false,
		itemsLocked = false
	}: {
		userId: string;
		initial: {
			title: string;
			description: string;
			category: string;
			visibility: TemplateVisibility;
			format: TemplateFormat;
			bracketOrder: BracketOrder;
			tiers: Tier[];
			items: EditableItem[];
		};
		submitLabel: string;
		cancelHref: string;
		formatLocked?: boolean;
		itemsLocked?: boolean;
	} = $props();

	const FORMATS: { value: TemplateFormat; label: string; hint: string }[] = [
		{
			value: "tier_list",
			label: "Tier list",
			hint: "Sort the items into tiers, from S to D."
		},
		{
			value: "bracket",
			label: "Tournament bracket",
			hint: "Items face off two at a time until one winner is left."
		},
		{
			value: "blind",
			label: "Blind ranking",
			hint: `Items show up one at a time. Place each in a top ${MAX_BLIND_ITEMS} without knowing what’s next.`
		}
	];
	// svelte-ignore state_referenced_locally
	let format = $state<TemplateFormat>(initial.format);
	// svelte-ignore state_referenced_locally
	let bracketOrder = $state<BracketOrder>(initial.bracketOrder);
	const isBracket = $derived(format === "bracket");
	const isBlind = $derived(format === "blind");
	const formatName = $derived(isBlind ? "blind ranking" : "bracket");
	const maxItems = $derived(
		isBracket ? MAX_BRACKET_ITEMS : isBlind ? MAX_BLIND_ITEMS : MAX_ITEMS
	);
	const limitName = $derived(
		isBracket
			? "A tournament bracket"
			: isBlind
				? "A blind ranking"
				: "A template"
	);

	// The form owns its state after the first render
	// svelte-ignore state_referenced_locally
	let tiers = $state<Tier[]>(structuredClone(initial.tiers));
	// svelte-ignore state_referenced_locally
	let items = $state<EditableItem[]>(initial.items);
	/** How many items skip the first round of a bracket (a bye). */
	const byes = $derived(byeCount(items.length));
	let status = $state<string | null>(null);
	let submitting = $state(false);
	// svelte-ignore state_referenced_locally
	let visibility = $state<TemplateVisibility>(initial.visibility);
	const visibilityHint = $derived(
		TEMPLATE_VISIBILITY.find((v) => v.value === visibility)?.hint
	);
</script>

<form
	class="form wide"
	method="POST"
	use:enhance={async ({ formData, cancel }) => {
		const named = items.filter((i) => i.label.trim());
		if (named.length !== items.length) {
			showError("Every item needs a name.");
			cancel();
			return;
		}
		if (items.length < 2) {
			showError("Add at least two items to rank.");
			cancel();
			return;
		}
		if (isBlind && items.length < MIN_BLIND_ITEMS) {
			showError(`A blind ranking needs at least ${MIN_BLIND_ITEMS} items.`);
			cancel();
			return;
		}
		if (items.length > maxItems) {
			showError(
				`${limitName} can have at most ${maxItems} items. Remove ${items.length - maxItems} to continue.`
			);
			cancel();
			return;
		}

		submitting = true;
		try {
			await appendItemsToForm(formData, items, userId, (done, total) => {
				status = `Uploading images… ${done + 1}/${total}`;
			});
			status = "Saving…";
		} catch (err) {
			showError(
				`Image upload failed: ${err instanceof Error ? err.message : "unknown error"}`
			);
			submitting = false;
			status = null;
			cancel();
			return;
		}

		return async ({ result, update }) => {
			toastFailure(result);
			await update({ reset: false });
			submitting = false;
			status = null;
		};
	}}
>
	<input type="hidden" name="format" value={format} />
	<div class="top card">
		{#if formatLocked}
			<p class="muted format-note">
				Format: <strong>{FORMATS.find((f) => f.value === format)?.label}</strong
				>
			</p>
		{:else}
			<fieldset class="field">
				<legend class="field-label">Format</legend>
				<div class="formats">
					{#each FORMATS as f (f.value)}
						<label class="format-option" class:chosen={format === f.value}>
							<input
								type="radio"
								name="format_choice"
								value={f.value}
								bind:group={format}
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
												></span>{#each Array(n) as _, i (i)}<span
													></span>{/each}</span
											>{/each}</span
									>
								{/if}
							</span>
							<span class="format-text">
								<strong>{f.label}</strong>
								<span class="muted">{f.hint}</span>
							</span>
						</label>
					{/each}
				</div>
			</fieldset>
		{/if}

		<div class="field">
			<label for="title">Title</label>
			<input
				id="title"
				name="title"
				type="text"
				required
				maxlength="100"
				placeholder="Cafeteria food, week 42"
				value={initial.title}
			/>
		</div>

		<div class="field">
			<label for="description"
				>Description <span class="muted">(optional)</span></label
			>
			<textarea
				id="description"
				name="description"
				maxlength="500"
				placeholder="What are we ranking, and why?"
				>{initial.description}</textarea
			>
		</div>

		<div class="pair">
			<div class="field">
				<label for="category">Category</label>
				<select id="category" name="category" required value={initial.category}>
					{#each CATEGORIES as c (c)}<option value={c}>{c}</option>{/each}
				</select>
			</div>

			<div class="field">
				<label for="visibility">Who can find it?</label>
				<select id="visibility" name="visibility" bind:value={visibility}>
					{#each TEMPLATE_VISIBILITY as v (v.value)}<option value={v.value}
							>{v.label}</option
						>{/each}
				</select>
				<small>{visibilityHint}</small>
			</div>
		</div>
	</div>
	<div class="body">
		<input type="hidden" name="tiers" value={JSON.stringify(tiers)} />
		{#if isBracket}
			<fieldset class="field">
				<legend class="field-label">Bracket</legend>
				<small
					>Everyone fills out the same bracket, so results can be compared.{#if itemsLocked}
						It can’t change any more, because people have filled it out.{/if}</small
				>
				<input type="hidden" name="bracket_order" value={bracketOrder} />
				<div class="orders">
					<label class="order-option">
						<input
							type="radio"
							name="bracket_order_choice"
							value="shuffled"
							bind:group={bracketOrder}
							disabled={itemsLocked}
						/>
						<span
							><strong>Shuffle</strong>
							<span class="muted"
								>A random first round. With an uneven number of items, random
								items skip the first round (a bye).</span
							></span
						>
					</label>
					<label class="order-option">
						<input
							type="radio"
							name="bracket_order_choice"
							value="ordered"
							bind:group={bracketOrder}
							disabled={itemsLocked}
						/>
						<span
							><strong>In the order added</strong>
							<span class="muted"
								>Matches follow the list. With an uneven number of items, the
								first items skip the first round, like top seeds, so put your
								favourites first. Drag the items to reorder them.</span
							></span
						>
					</label>
				</div>
				{#if items.length >= 2}
					<p class="muted bye-note">
						{#if byes === 0}
							{items.length} items: everyone plays in the first round.
						{:else}
							{items.length} items: {byes}
							{byes === 1 ? "item skips" : "items skip"} the first round ({bracketOrder ===
							"ordered"
								? `the first ${byes === 1 ? "one" : byes} in the list`
								: "picked at random"}).
						{/if}
					</p>
				{/if}
			</fieldset>
		{:else if isBlind}
			<fieldset class="field">
				<legend class="field-label">Blind ranking</legend>
				<small
					>Which order do the items show up in? You can change this later; it
					only affects new rankings.</small
				>
				<input type="hidden" name="bracket_order" value={bracketOrder} />
				<div class="orders">
					<label class="order-option">
						<input
							type="radio"
							name="bracket_order_choice"
							value="shuffled"
							bind:group={bracketOrder}
						/>
						<span
							><strong>Random for everyone</strong>
							<span class="muted"
								>Each ranking gets the items in its own random order.</span
							></span
						>
					</label>
					<label class="order-option">
						<input
							type="radio"
							name="bracket_order_choice"
							value="ordered"
							bind:group={bracketOrder}
						/>
						<span
							><strong>In the order added</strong>
							<span class="muted"
								>Everyone gets the items in the same order: the list below. Drag
								the items to reorder them.</span
							></span
						>
					</label>
				</div>
				<p class="muted bye-note">
					{#if items.length < MIN_BLIND_ITEMS}
						Add {MIN_BLIND_ITEMS} to {MAX_BLIND_ITEMS} items. Every item gets a spot.
					{:else if items.length <= MAX_BLIND_ITEMS}
						{items.length} items: a top {items.length}, every item gets a spot.
					{:else}
						A blind ranking can have at most {MAX_BLIND_ITEMS} items.
					{/if}
				</p>
			</fieldset>
		{:else}
			<fieldset class="field">
				<legend class="field-label">Tiers</legend>
				<small
					>The starting tiers for new rankings. People can still rename or add
					tiers in their own ranking.</small
				>
				<TierControls bind:tiers />
			</fieldset>
		{/if}

		<fieldset class="field">
			<legend class="visually-hidden">Items</legend>
			{#if itemsLocked}
				<p class="field-label">
					Items <span class="muted">({items.length})</span>
				</p>
				<p class="muted locked-note">
					The items can’t change once someone has filled out the {formatName},
					because their picks depend on them.
				</p>
				<div class="locked-items">
					{#each items as item (item.key)}
						<div class="item-tile">
							<ItemTile
								item={{
									id: item.key,
									label: item.label,
									image_path: item.imagePath,
									position: 0
								}}
							/>
						</div>
					{/each}
				</div>
			{:else}
				<ItemsEditor bind:items max={maxItems} />
				{#if (isBracket || isBlind) && items.length > maxItems}
					<p class="form-error">
						{limitName} can have at most {maxItems} items. Remove {items.length -
							maxItems} to continue.
					</p>
				{/if}
			{/if}
		</fieldset>
	</div>

	<div class="save-bar">
		<a href={cancelHref} class="muted">Cancel</a>
		<button class="btn" type="submit" disabled={submitting}>
			{submitting ? (status ?? "Saving…") : submitLabel}
		</button>
	</div>
</form>

<style>
	.wide {
		max-width: none;
		gap: 24px;
	}
	fieldset {
		border: none;
		padding: 0;
		margin: 0;
		min-width: 0;
	}
	legend {
		padding: 0;
		margin-bottom: 6px;
	}
	.top {
		display: grid;
		gap: 18px;
		padding: 20px;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 18px;
		align-items: start;
	}
	/* Items on the left, the tiers (or the order of a bracket or blind ranking) on the right */
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 24px;
		align-items: start;
	}
	.body > fieldset:last-child {
		grid-column: 1;
		grid-row: 1;
	}
	.body > fieldset:not(:last-child) {
		grid-column: 2;
		grid-row: 1;
		padding: 18px;
		border-radius: var(--radius);
		background: var(--surface);
	}
	.save-bar {
		position: sticky;
		bottom: 0;
		/* Above the item cards' number badges and tier labels while scrolling */
		z-index: 5;
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 16px;
		margin-inline: calc(50% - 50vw);
		padding: 12px calc(50vw - 50%);
		border-top: 1px solid var(--line);
		background: var(--surface-deep);
	}
	.format-note {
		margin: 0;
	}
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
	.order-option {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		padding: 12px 14px;
		border: 2px solid var(--line);
		border-radius: var(--radius-small);
		background: var(--surface-deep);
		cursor: pointer;
	}
	.order-option:has(input:checked) {
		border-color: var(--accent);
	}
	.order-option input {
		margin-top: 3px;
		accent-color: var(--accent);
	}
	.order-option > span {
		display: grid;
		gap: 2px;
	}
	.order-option .muted {
		font-size: 0.875rem;
	}
	.orders {
		display: grid;
		gap: 8px;
		margin-top: 6px;
	}
	.order-option:has(input:disabled) {
		cursor: default;
		opacity: 0.7;
	}
	.bye-note {
		margin: 8px 0 0;
		font-size: 0.875rem;
	}
	.locked-note {
		margin: 0 0 10px;
		font-size: 0.875rem;
	}
	.locked-items {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	@media (max-width: 860px) {
		.body {
			grid-template-columns: 1fr;
		}
		.body > fieldset:last-child,
		.body > fieldset:not(:last-child) {
			grid-column: auto;
			grid-row: auto;
		}
	}
	@media (max-width: 560px) {
		.top {
			padding: 16px;
		}
		.pair {
			grid-template-columns: 1fr;
		}
		.formats {
			grid-template-columns: 1fr;
		}
		/* Phones: each format is a row, with the drawing on the left */
		.format-option {
			flex-direction: row;
			align-items: center;
		}
		.format-art {
			flex: none;
			width: 96px;
		}
		.save-bar {
			justify-content: space-between;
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
</style>
