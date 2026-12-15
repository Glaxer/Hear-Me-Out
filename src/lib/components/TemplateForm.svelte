<script lang="ts">
	import { enhance } from "$app/forms";
	import ItemsEditor from "./ItemsEditor.svelte";
	import ItemTile from "./ItemTile.svelte";
	import { byeCount, MAX_BRACKET_ITEMS, type BracketOrder } from "$lib/bracket";
	import { MAX_BLIND_ITEMS, MIN_BLIND_ITEMS } from "$lib/blind";
	import { MAX_KOTH_ITEMS, MIN_KOTH_ITEMS } from "$lib/koth";
	import { formatNoun } from "$lib/formats";
	import TierFold from "./TierFold.svelte";
	import FormatPicker, { FORMATS } from "./FormatPicker.svelte";
	import { showError, toastFailure } from "$lib/formErrors.svelte";
	import {
		appendItemsToForm,
		dropPictures,
		MAX_ITEMS,
		type EditableItem
	} from "$lib/items";
	import { CATEGORIES, DEFAULT_UNRANKABLE_LABEL } from "$lib/tiers";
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
		submitShort = undefined,
		cancelHref,
		formatLocked = false,
		itemsLocked = false,
		kicker,
		back = null,
		note = ""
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
			/** Tier lists: the name of the row for items people can't rank. */
			unrankableLabel?: string;
			items: EditableItem[];
		};
		submitLabel: string;
		/** Phones: a shorter button label, so the save bar stays one row. */
		submitShort?: string;
		cancelHref: string;
		formatLocked?: boolean;
		itemsLocked?: boolean;
		/** Small line above the title in the header, e.g. "New template". */
		kicker: string;
		back?: { href: string; label: string } | null;
		/** A short explanation under the description, in the header. */
		note?: string;
	} = $props();

	// svelte-ignore state_referenced_locally
	let format = $state<TemplateFormat>(initial.format);
	// svelte-ignore state_referenced_locally
	let bracketOrder = $state<BracketOrder>(initial.bracketOrder);
	const isBracket = $derived(format === "bracket");
	const isBlind = $derived(format === "blind");
	const isKoth = $derived(format === "koth");
	const formatName = $derived(formatNoun(format));
	const maxItems = $derived(
		isBracket ? MAX_BRACKET_ITEMS : isBlind ? MAX_BLIND_ITEMS : MAX_ITEMS
	);
	const limitName = $derived(
		isBracket
			? "A tournament bracket"
			: isBlind
				? "A blind ranking"
				: isKoth
					? "King of the hill"
					: "A template"
	);

	// The form owns its state after the first render
	// svelte-ignore state_referenced_locally
	let tiers = $state<Tier[]>(structuredClone(initial.tiers));
	// svelte-ignore state_referenced_locally
	let unrankableLabel = $state(
		initial.unrankableLabel ?? DEFAULT_UNRANKABLE_LABEL
	);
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
		if (isKoth && items.length < MIN_KOTH_ITEMS) {
			showError(`King of the hill needs at least ${MIN_KOTH_ITEMS} items.`);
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
			if (result.type === "failure") dropPictures(items, result.data?.blocked);
			await update({ reset: false });
			submitting = false;
			status = null;
		};
	}}
>
	<input type="hidden" name="format" value={format} />
	<!-- Header: a cover made from the first four items, the title and description as big fields -->
	<header class="band band-top form-head">
		<div class="cover" aria-hidden="true">
			{#each [0, 1, 2, 3] as i (i)}
				{@const src = items[i]?.preview}
				<span class="cover-tile"
					>{#if src}<img {src} alt="" />{/if}</span
				>
			{/each}
			<span class="cover-chip">From your first 4 items</span>
		</div>
		<div class="head-main">
			{#if back}<a class="back-pill back" href={back.href}
					><span class="arrow" aria-hidden="true">←</span><span class="label"
						>Back to {back.label}</span
					></a
				>{/if}
			<p class="kicker">{kicker}</p>
			<label class="visually-hidden" for="title">Title</label>
			<input
				class="title-input"
				id="title"
				name="title"
				type="text"
				required
				maxlength="100"
				placeholder="Name your template"
				value={initial.title}
			/>
			<label class="visually-hidden" for="description"
				>Description (optional)</label
			>
			<textarea
				class="description-input"
				id="description"
				name="description"
				maxlength="500"
				rows="1"
				placeholder="Add a description (optional)"
				>{initial.description}</textarea
			>
			{#if note}<p class="muted note">{note}</p>{/if}
		</div>
		<button class="btn head-save" type="submit" disabled={submitting}>
			{submitting ? (status ?? "Saving…") : submitLabel}
		</button>
	</header>

	<div class="top card">
		<fieldset class="field">
			<legend class="field-label">Format</legend>
			<FormatPicker bind:value={format} locked={formatLocked} />
			{#if formatLocked}<small
					>The format can’t change once a template is made, since rankings
					depend on it.</small
				>{/if}
		</fieldset>

		<div class="side-fields">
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
		<input type="hidden" name="unrankable_label" value={unrankableLabel} />
		{#if isBracket}
			<fieldset class="field">
				<legend class="field-label">Bracket</legend>
				<small
					>Everyone fills out the same bracket, so results can be compared.{#if itemsLocked}{" "}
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
		{:else if isKoth}
			<fieldset class="field">
				<legend class="field-label">King of the hill</legend>
				<small
					>Which order do the challengers come in? You can change this later; it
					only affects new runs.</small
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
								>Each run gets the items in its own random order.</span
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
								>Everyone gets the items in the same order: the first is the
								first king. Drag the items to reorder them.</span
							></span
						>
					</label>
				</div>
				<p class="muted bye-note">
					{#if items.length < MIN_KOTH_ITEMS}
						Add {MIN_KOTH_ITEMS} to {MAX_KOTH_ITEMS} items.
					{:else}
						{items.length} items: {items.length - 1} matches to crown a king.
					{/if}
				</p>
			</fieldset>
		{:else}
			<TierFold
				bind:tiers
				bind:unrankableLabel
				hint="The starting tiers for new rankings. People can still rename or add tiers in their own ranking."
			/>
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
		<a href={cancelHref} class="muted cancel">Cancel</a>
		<span class="muted summary"
			>{FORMATS.find((f) => f.value === format)?.short} · {items.length}
			{items.length === 1 ? "item" : "items"}</span
		>
		<button class="btn" type="submit" disabled={submitting}>
			{#if submitting}{status ?? "Saving…"}{:else}<span class="label-long"
					>{submitLabel}</span
				><span class="label-short">{submitShort ?? submitLabel}</span>{/if}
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
	/* Format on the left, category and visibility stacked on the right */
	.top {
		grid-template-columns: minmax(0, 1fr) 300px;
		align-items: start;
	}
	.side-fields {
		display: grid;
		gap: 18px;
	}
	.form-head {
		display: grid;
		grid-template-columns: 160px minmax(0, 1fr) auto;
		gap: 28px;
		align-items: center;
		margin-bottom: 0;
		padding-block: 32px;
	}
	.cover {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px;
		width: 160px;
		aspect-ratio: 1;
		border-radius: 14px;
		overflow: hidden;
	}
	.cover-tile {
		position: relative;
		background: var(--surface-2);
	}
	.cover-tile img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.cover-chip {
		position: absolute;
		left: 50%;
		bottom: 8px;
		translate: -50% 0;
		padding: 3px 10px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.7);
		font-size: 0.6875rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.head-main {
		display: grid;
		gap: 6px;
		min-width: 0;
	}
	.back {
		justify-self: start;
		margin-bottom: 4px;
	}
	.kicker {
		margin: 0;
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.title-input,
	.description-input {
		min-height: 0;
		padding: 2px 0 6px;
		border: none;
		border-bottom: 2px dashed var(--surface-3);
		border-radius: 0;
		background: none;
	}
	.title-input {
		font-family: var(--font-display);
		font-size: clamp(1.75rem, 4.5vw, 3.25rem);
		font-weight: 800;
		line-height: 1.1;
	}
	.description-input {
		resize: none;
		field-sizing: content;
		color: var(--ink-soft);
		font-size: 1rem;
	}
	.title-input:focus,
	.description-input:focus {
		outline: none;
		border-bottom-color: var(--accent);
	}
	.title-input::placeholder,
	.description-input::placeholder {
		color: var(--ink-faint);
	}
	.note {
		margin: 4px 0 0;
		max-width: 60ch;
		font-size: 0.875rem;
	}
	.head-save {
		align-self: start;
	}
	/* Items on the left, the tiers (or the order of a bracket or blind ranking) on the right */
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 24px;
		align-items: start;
	}
	.body > :global(fieldset):last-child {
		grid-column: 1;
		grid-row: 1;
	}
	.body > :global(fieldset):not(:last-child) {
		grid-column: 2;
		grid-row: 1;
		padding: 18px;
		border-radius: var(--radius);
		background: var(--surface);
	}
	.summary,
	.label-short {
		display: none;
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
		.top {
			grid-template-columns: minmax(0, 1fr);
		}
		/* The cover becomes a strip of four, and saving is in the bar at the bottom */
		.form-head {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
			padding-block: 20px 24px;
		}
		.cover {
			grid-template-columns: repeat(4, minmax(0, 1fr));
			width: 100%;
			aspect-ratio: auto;
		}
		.cover-tile {
			aspect-ratio: 1;
		}
		.cover-chip {
			left: auto;
			right: 8px;
			translate: none;
		}
		.head-save {
			display: none;
		}
		.body {
			grid-template-columns: 1fr;
		}
		.body > :global(fieldset):last-child,
		.body > :global(fieldset):not(:last-child) {
			grid-column: auto;
			grid-row: auto;
		}
	}
	@media (max-width: 560px) {
		.top {
			padding: 16px;
		}
		.save-bar {
			justify-content: space-between;
		}
		/* Phones: what you're making instead of Cancel, so the bar stays one row */
		.cancel {
			display: none;
		}
		.summary {
			display: inline;
			font-size: 0.9375rem;
			white-space: nowrap;
		}
		.label-long {
			display: none;
		}
		.label-short {
			display: inline;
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
