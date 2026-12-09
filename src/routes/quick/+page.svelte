<script lang="ts">
	import { imageUrl } from "$lib/images";
	import { setAuthPreview } from "$lib/authDialog.svelte";
	import { enhance } from "$app/forms";
	import { page } from "$app/state";
	import { onDestroy, onMount, tick } from "svelte";
	import BlindEditor from "$lib/components/BlindEditor.svelte";
	import BracketEditor from "$lib/components/BracketEditor.svelte";
	import ExportImage from "$lib/components/ExportImage.svelte";
	import ItemsEditor from "$lib/components/ItemsEditor.svelte";
	import FormatPicker from "$lib/components/FormatPicker.svelte";
	import SocialMeta from "$lib/components/SocialMeta.svelte";
	import TierFold from "$lib/components/TierFold.svelte";
	import TierEditor from "$lib/components/TierEditor.svelte";
	import { showError, toastFormError } from "$lib/formErrors.svelte";
	import { appendItemsToForm, MAX_ITEMS, type EditableItem } from "$lib/items";
	import {
		buildSeed,
		byeCount,
		emptyPicks,
		matches,
		MAX_BRACKET_ITEMS,
		seedMatchesItems,
		type BracketOrder,
		type Picks,
		type Slot
	} from "$lib/bracket";
	import {
		isDone,
		MAX_BLIND_ITEMS,
		MIN_BLIND_ITEMS,
		restoreBlind,
		type BlindState
	} from "$lib/blind";
	import { formatNoun } from "$lib/formats";
	import ConfirmDialog from "$lib/components/ConfirmDialog.svelte";
	import {
		clearQuickDraft,
		loadQuickDraft,
		saveQuickDraft,
		type QuickDraft
	} from "$lib/quickDraft";
	import { defaultTiers } from "$lib/tiers";
	import type {
		ListVisibility,
		Placements,
		TemplateFormat,
		TemplateItem,
		Tier
	} from "$lib/types";
	import type { ActionData, PageData } from "./$types";

	/**
	 * Quick tier list or bracket, in two steps:
	 * 1. Setup: the format, the tiers (or bracket order) and items, like the template form.
	 * 2. Rank: the board or the match-by-match picker, with "Share" (picture) and
	 *    "Save & share" (link).
	 * No account needed; everything stays in this browser until it's saved.
	 */
	let { data, form }: { data: PageData; form: ActionData } = $props();
	toastFormError(() => form);

	let phase = $state<"loading" | "choose" | "edit">("loading");
	let found = $state.raw<QuickDraft | null>(null); // an unfinished list, waiting for "Continue / Start over"

	let title = $state("");
	let visibility = $state<ListVisibility>("unlisted");
	// Edited in place by the tier settings in the setup step
	let tiers = $state<Tier[]>(defaultTiers());
	// Replaced as a whole on every change (never mutated), so a plain value is enough
	let placements = $state.raw<Placements>({});
	let items = $state<EditableItem[]>([]);
	// Shown in the log in popup: what's kept while logging in
	$effect(() =>
		setAuthPreview(
			`quick ${nounFor(format)}`,
			items.map((i) => ({
				label: i.label,
				src: i.preview ?? imageUrl(i.imagePath)
			}))
		)
	);
	let mode = $state<"setup" | "rank">("setup");
	// Brackets: the first round (with item keys) is built when going to rank, then kept
	let format = $state<TemplateFormat>("tier_list");
	let bracketOrder = $state<BracketOrder>("shuffled");
	let seed = $state.raw<Slot[] | null>(null);
	let picks = $state.raw<Picks>([]);
	const isBracket = $derived(format === "bracket");
	const isBlind = $derived(format === "blind");
	// Blind rankings: the order and spots so far (with item keys); null = not started
	let blind = $state.raw<BlindState | null>(null);
	const blindDone = $derived(!!blind && isDone(blind));
	const maxItems = $derived(
		isBracket ? MAX_BRACKET_ITEMS : isBlind ? MAX_BLIND_ITEMS : MAX_ITEMS
	);
	const byes = $derived(byeCount(items.length));
	const bracketDone = $derived(
		!!seed &&
			picks.length === seed.length - 1 &&
			matches(seed, picks).every((m) => m.winner)
	);
	/** Changes each time the ranking board opens, so it starts from the current state. */
	let boardKey = $state(0);

	let formEl = $state<HTMLFormElement>();
	let submitting = $state(false);
	let status = $state<string | null>(null);

	const nounFor = (f: TemplateFormat | undefined) => formatNoun(f);
	const titleFor = (f: TemplateFormat) =>
		data.username ? `${data.username}’s ${nounFor(f)}` : `My ${nounFor(f)}`;
	const defaultTitle = $derived(titleFor(format));
	/** Switching format swaps the title too, as long as it's still the suggested one. */
	function setFormat(next: TemplateFormat) {
		if (title === titleFor(format)) title = titleFor(next);
		format = next;
	}

	// ---------- Draft: load, continue, start over ----------

	function restore(draft: QuickDraft) {
		title = draft.title;
		visibility = draft.visibility;
		tiers = draft.tiers;
		placements = draft.placements;
		format = draft.format ?? "tier_list";
		bracketOrder = draft.bracketOrder ?? "shuffled";
		seed = draft.seed ?? null;
		picks = draft.picks ?? [];
		blind = draft.blind ?? null;
		items = draft.items.map((i) => ({
			key: i.key,
			id: null,
			label: i.label,
			imagePath: null,
			fullImagePath: null,
			blob: i.thumb,
			fullBlob: i.full,
			preview: i.thumb ? URL.createObjectURL(i.thumb) : null
		}));
		mode = items.length >= 2 ? "rank" : "setup";
		if (mode === "rank" && !title.trim()) title = defaultTitle;
		boardKey++;
		phase = "edit";
	}

	function startFresh() {
		releasePreviews();
		// The front page links straight to a format with ?format=bracket or ?format=blind
		const wanted = page.url.searchParams.get("format");
		format = wanted === "bracket" || wanted === "blind" ? wanted : "tier_list";
		// Named at the start if you like; left empty, it gets the suggested name when ranking
		title = "";
		visibility = "unlisted";
		tiers = defaultTiers();
		placements = {};
		items = [];
		bracketOrder = "shuffled";
		seed = null;
		picks = [];
		blind = null;
		mode = "setup";
		phase = "edit";
	}

	let startOverDialog = $state<ReturnType<typeof ConfirmDialog>>();
	// While choosing, the draft's format isn't loaded yet
	const startOverNoun = $derived(
		nounFor(phase === "choose" ? found?.format : format)
	);

	async function startOver() {
		await clearQuickDraft();
		found = null;
		startFresh();
	}

	onMount(async () => {
		const draft = await loadQuickDraft();
		const resume = page.url.searchParams.get("resume") === "1";
		if (draft && resume && data.user) {
			// Back from logging in after pressing "Save & share": finish saving straight away
			if (
				draft.title === "My tier list" ||
				draft.title === "My bracket" ||
				draft.title === "My blind ranking"
			)
				draft.title = titleFor(draft.format ?? "tier_list");
			restore(draft);
			await tick();
			formEl?.requestSubmit();
		} else if (draft && draft.items.length) {
			found = draft;
			phase = "choose";
		} else {
			startFresh();
		}
	});

	function releasePreviews() {
		for (const item of items)
			if (item.preview?.startsWith("blob:")) URL.revokeObjectURL(item.preview);
	}
	onDestroy(releasePreviews);

	// Keep the draft in the browser (shortly after each change, not on every keystroke)
	let saveTimer: ReturnType<typeof setTimeout> | undefined;
	function snapshot(): Omit<QuickDraft, "updatedAt"> {
		return {
			title,
			visibility,
			// Plain copy: browser storage can't store Svelte's live state objects
			tiers: $state.snapshot(tiers) as Tier[],
			placements,
			items: items.map((i) => ({
				key: i.key,
				label: i.label,
				thumb: i.blob,
				full: i.fullBlob
			})),
			format,
			bracketOrder,
			seed,
			picks,
			blind
		};
	}
	$effect(() => {
		if (phase !== "edit") return;
		// Read everything that should trigger a save
		void [title, visibility, JSON.stringify(tiers), JSON.stringify(placements)];
		void [format, bracketOrder, seed, picks, blind];
		void items.map((i) => [i.key, i.label, i.blob]);
		clearTimeout(saveTimer);
		saveTimer = setTimeout(() => saveQuickDraft(snapshot()), 400);
	});

	// ---------- Ranking ----------

	/** The items in the shape the ranking board expects (pictures shown straight from the browser). */
	const boardItems = $derived<TemplateItem[]>(
		items.map((i, position) => ({
			id: i.key,
			label: i.label || "Untitled",
			image_path: i.preview,
			position
		}))
	);

	/** Drops placements for items or tiers that were removed during setup. */
	function cleanPlacements(): Placements {
		const keys = new Set(items.map((i) => i.key));
		return Object.fromEntries(
			tiers.map((t) => [
				t.id,
				(placements[t.id] ?? []).filter((k) => keys.has(k))
			])
		);
	}

	function goRank() {
		if (items.length < 2) return showError("Add at least two items first.");
		if (items.some((i) => !i.label.trim()))
			return showError("Every item needs a name.");
		if (isBracket) {
			if (items.length > MAX_BRACKET_ITEMS)
				return showError(
					`A tournament bracket can have at most ${MAX_BRACKET_ITEMS} items.`
				);
			// Build the bracket if there's none yet, or the items or order changed
			const keys = items.map((i) => i.key);
			const fits =
				bracketOrder === "ordered"
					? JSON.stringify(seed) === JSON.stringify(buildSeed(keys, "ordered"))
					: seedMatchesItems(seed, keys);
			if (!fits) {
				seed = buildSeed(keys, bracketOrder);
				picks = emptyPicks(seed);
			}
		} else if (isBlind) {
			if (items.length < MIN_BLIND_ITEMS)
				return showError(
					`A blind ranking needs at least ${MIN_BLIND_ITEMS} items.`
				);
			if (items.length > MAX_BLIND_ITEMS)
				return showError(
					`A blind ranking can have at most ${MAX_BLIND_ITEMS} items. Remove ${items.length - MAX_BLIND_ITEMS} to continue.`
				);
			// Keep a ranking in progress only if the items are still the same
			if (
				blind &&
				!restoreBlind(
					blind,
					items.map((i) => i.key)
				)
			)
				blind = null;
		} else if (tiers.some((t) => !t.label.trim()))
			return showError("Every tier needs a name.");
		placements = cleanPlacements();
		if (!title.trim()) title = defaultTitle;
		boardKey++;
		mode = "rank";
		window.scrollTo({ top: 0 });
	}

	function backToSetup() {
		mode = "setup";
		window.scrollTo({ top: 0 });
	}

	function onBoardChange(t: Tier[], p: Placements) {
		tiers = t;
		placements = p;
	}

	// Tier lists can be shared as they are; brackets and blind rankings once they're done
	const canShare = $derived(
		mode === "rank" && (isBracket ? bracketDone : isBlind ? blindDone : true)
	);
	const exportOptions = $derived({
		title: title.trim() || defaultTitle,
		author: data.username ?? "",
		templateTitle: "", // a quick list has no separate template to mention
		tiers,
		placements,
		items: boardItems,
		link: page.url.host,
		bracket: isBracket && seed ? { seed, picks } : undefined,
		blind: isBlind && blind ? { slots: blind.slots } : undefined
	});
</script>

<SocialMeta
	title="Make a quick tier list"
	description="Drop in some pictures or names, rank them, and save it as an image. No account needed."
/>

<header class="band band-top quick-head">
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
		<p class="kicker">
			{isBracket
				? "Quick bracket"
				: isBlind
					? "Quick blind ranking"
					: "Quick tier list"}
		</p>
		{#if phase === "edit" && mode === "setup"}
			<label class="visually-hidden" for="quick-name">Name</label>
			<input
				class="name-input"
				id="quick-name"
				type="text"
				maxlength="100"
				placeholder="Name it (optional)"
				autocomplete="off"
				bind:value={title}
			/>
		{:else if phase === "edit"}
			<label class="visually-hidden" for="quick-title">Title</label>
			<!-- A textarea so long titles wrap on phones; it stays one line of text -->
			<textarea
				class="name-input"
				id="quick-title"
				form="quick-form"
				name="title"
				rows="1"
				required
				maxlength="100"
				bind:value={title}
				onkeydown={(e) => {
					if (e.key === "Enter") e.preventDefault();
				}}
				oninput={() => (title = title.replace(/\s*\n\s*/g, " "))}></textarea>
			{#if data.user}
				<div class="visibility">
					<label for="quick-visibility">Who can see it?</label>
					<select
						id="quick-visibility"
						form="quick-form"
						name="list_visibility"
						bind:value={visibility}
					>
						<option value="unlisted">Only people with the link</option>
						<option value="private">Only me</option>
					</select>
				</div>
			{/if}
		{:else}
			<h1>{title.trim() || defaultTitle}</h1>
		{/if}
		<p class="muted lead">
			{#if mode === "rank" && isBlind}
				Place each item without knowing what comes next.
			{:else if mode === "rank" && isBracket}
				Pick the winner of each match.
			{:else if mode === "rank"}
				Drag the items into the tiers.
			{:else if phase === "edit"}
				Left empty, it’s called “{defaultTitle}”.
			{/if}
			{data.user
				? "Save it to get a link."
				: "No account needed. Save it as an image, or log in to get a link."}
		</p>
	</div>
	{#if phase === "edit" && items.length}
		<div class="head-actions">
			{#if canShare}<ExportImage
					options={exportOptions}
					noLinkHint={`Save your ${nounFor(format)} to get a link to share.`}
				/>{/if}
			<button
				type="button"
				class="link-button muted start-over"
				onclick={() => startOverDialog?.open()}>Start over</button
			>
		</div>
	{/if}
</header>

{#if phase === "loading"}
	<p class="muted">Loading…</p>
{:else if phase === "choose" && found}
	<div class="card resume">
		<h2>You have an unfinished {nounFor(found.format)}</h2>
		<p class="muted">
			<strong>{found.title || "Untitled"}</strong> · {found.items.length} items. It’s
			saved in this browser only.
		</p>
		<div class="row">
			<button type="button" class="btn" onclick={() => found && restore(found)}
				>Continue</button
			>
			<button
				type="button"
				class="btn btn-secondary"
				onclick={() => startOverDialog?.open()}>Start over</button
			>
		</div>
	</div>
{:else}
	{#if mode === "setup"}
		<div class="setup">
			<fieldset class="field">
				<legend class="field-label">Format</legend>
				<FormatPicker value={format} name="quick_format" onpick={setFormat} />
			</fieldset>

			<!-- Wide screens: the items on the left, these options on the right -->
			<div class="setup-options">
				{#if isBracket}
					<fieldset class="field">
						<legend class="field-label">Bracket</legend>
						<div class="orders">
							<label class="option">
								<input
									type="radio"
									name="quick_order"
									value="shuffled"
									bind:group={bracketOrder}
								/>
								<span class="option-text"
									><strong>Shuffle</strong>
									<span class="muted"
										>A random first round. With an uneven number of items,
										random items skip the first round (a bye).</span
									></span
								>
							</label>
							<label class="option">
								<input
									type="radio"
									name="quick_order"
									value="ordered"
									bind:group={bracketOrder}
								/>
								<span class="option-text"
									><strong>In the order added</strong>
									<span class="muted"
										>Matches follow the list. The first items skip the first
										round if needed, so put your favourites first.</span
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
						<div class="orders">
							<label class="option">
								<input
									type="radio"
									name="quick_order"
									value="shuffled"
									bind:group={bracketOrder}
								/>
								<span class="option-text"
									><strong>Random order</strong>
									<span class="muted"
										>The items show up in a random order, so even you don’t know
										what’s next.</span
									></span
								>
							</label>
							<label class="option">
								<input
									type="radio"
									name="quick_order"
									value="ordered"
									bind:group={bracketOrder}
								/>
								<span class="option-text"
									><strong>In the order added</strong>
									<span class="muted"
										>The items show up in the order of the list below.</span
									></span
								>
							</label>
						</div>
						<p class="muted bye-note">
							{#if items.length < MIN_BLIND_ITEMS}
								Add {MIN_BLIND_ITEMS} to {MAX_BLIND_ITEMS} items. Every item gets
								a spot.
							{:else if items.length <= MAX_BLIND_ITEMS}
								{items.length} items: a top {items.length}, every item gets a
								spot.
							{:else}
								A blind ranking can have at most {MAX_BLIND_ITEMS} items. Remove {items.length -
									MAX_BLIND_ITEMS} to continue.
							{/if}
						</p>
					</fieldset>
				{:else}
					<TierFold
						bind:tiers
						hint="Rename, recolour or reorder them. You can still change them while ranking."
					/>
				{/if}
			</div>

			<div class="setup-items">
				<ItemsEditor bind:items max={maxItems} />
			</div>
		</div>

		<div class="save-bar setup-bar">
			<span class="muted"
				>{items.length < 2
					? "Add at least two items to rank them."
					: `${items.length} items, up to ${maxItems}.`}</span
			>
			<button
				type="button"
				class="btn"
				onclick={goRank}
				disabled={items.length < 2}>Go to rank →</button
			>
		</div>
	{:else}
		<p class="back">
			<button
				type="button"
				class="link-button muted"
				onclick={backToSetup}
				disabled={submitting}>← Back to setup</button
			>
		</p>

		<form
			id="quick-form"
			method="POST"
			bind:this={formEl}
			use:enhance={async ({ formData, cancel }) => {
				if (isBracket && !bracketDone) {
					showError("Pick a winner in every match first.");
					cancel();
					return;
				}
				if (isBlind && !blindDone) {
					showError("Fill every spot first.");
					cancel();
					return;
				}
				submitting = true;
				// Make sure the latest version is kept, e.g. while logging in
				clearTimeout(saveTimer);
				await saveQuickDraft(snapshot());

				if (data.user) {
					try {
						await appendItemsToForm(
							formData,
							items,
							data.user.id,
							(done, total) => {
								status = `Uploading pictures… ${done + 1}/${total}`;
							}
						);
					} catch (err) {
						showError(
							`Picture upload failed: ${err instanceof Error ? err.message : "unknown error"}`
						);
						submitting = false;
						status = null;
						cancel();
						return;
					}
					for (const item of items) formData.append("item_key", item.key);
					status = "Saving…";
				}

				return async ({ result, update }) => {
					if (
						result.type === "redirect" &&
						result.location.startsWith("/lists/")
					)
						await clearQuickDraft();
					await update({ reset: false });
					submitting = false;
					status = null;
				};
			}}
		>
			<input type="hidden" name="format" value={format} />
			{#if isBracket && seed}
				<input type="hidden" name="bracket_order" value={bracketOrder} />
				<input type="hidden" name="bracket_seed" value={JSON.stringify(seed)} />
				<input type="hidden" name="picks" value={JSON.stringify(picks)} />
				<input type="hidden" name="tiers" value={JSON.stringify(tiers)} />
				{#key boardKey}
					<BracketEditor
						items={boardItems}
						{seed}
						initialPicks={picks}
						onchange={(p) => (picks = p)}
					/>
				{/key}
			{:else if isBlind}
				<input type="hidden" name="bracket_order" value={bracketOrder} />
				<input
					type="hidden"
					name="picks"
					value={JSON.stringify(blind?.slots ?? [])}
				/>
				<input type="hidden" name="tiers" value={JSON.stringify(tiers)} />
				{#key boardKey}
					<BlindEditor
						items={boardItems}
						shuffled={bracketOrder !== "ordered"}
						initial={blind}
						onchange={(s) => (blind = s)}
					/>
				{/key}
			{:else}
				{#key boardKey}
					<TierEditor
						items={boardItems}
						initialTiers={tiers}
						initialPlacements={placements}
						onchange={onBoardChange}
					/>
				{/key}
			{/if}

			<div class="save-bar">
				{#if !data.user}
					<p class="muted note">
						Want a link to share instead? Log in or sign up to save it. Your
						{nounFor(format)} is kept while you do.
					</p>
				{/if}
				<div class="save-actions">
					<button
						class="btn"
						type="submit"
						disabled={submitting ||
							(isBracket && !bracketDone) ||
							(isBlind && !blindDone)}
					>
						{status ??
							(submitting
								? "One moment…"
								: data.user
									? "Save & get link"
									: "Save & share")}
					</button>
				</div>
			</div>
		</form>
	{/if}
{/if}

<ConfirmDialog
	bind:this={startOverDialog}
	title="Start over?"
	message="This deletes your unfinished {startOverNoun}."
	confirmLabel="Start over"
	cancelLabel="Keep it"
	danger
	onconfirm={startOver}
/>

<style>
	.quick-head {
		display: grid;
		grid-template-columns: 160px minmax(0, 1fr) auto;
		gap: 28px;
		align-items: center;
		margin-bottom: 24px;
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
	.kicker {
		margin: 0;
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.quick-head h1 {
		margin: 0;
		font-size: clamp(1.75rem, 4.5vw, 3.25rem);
		overflow-wrap: anywhere;
	}
	/* A big, quiet title field: like writing the name on top of the page */
	.name-input {
		min-height: 0;
		padding: 2px 0 6px;
		border: none;
		border-bottom: 2px dashed var(--surface-3);
		border-radius: 0;
		background: none;
		font-family: var(--font-display);
		font-size: clamp(1.75rem, 4.5vw, 3.25rem);
		font-weight: 800;
		line-height: 1.1;
	}
	textarea.name-input {
		resize: none;
		field-sizing: content;
	}
	.visibility {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		margin-top: 4px;
	}
	.visibility label {
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.visibility select {
		width: auto;
		min-height: 36px;
		font-size: 0.875rem;
	}
	@media (max-width: 560px) {
		.visibility {
			display: grid;
			gap: 6px;
		}
		.visibility select {
			width: 100%;
			min-height: 44px;
			font-size: 1rem;
		}
	}
	.name-input:focus {
		outline: none;
		border-bottom-color: var(--accent);
	}
	.name-input::placeholder {
		color: var(--ink-faint);
	}
	.lead {
		margin: 4px 0 0;
	}
	.head-actions {
		align-self: end;
		display: flex;
		align-items: center;
		gap: 16px;
	}
	@media (max-width: 860px) {
		.head-actions {
			grid-column: 1 / -1;
			justify-self: end;
		}
		.quick-head {
			grid-template-columns: minmax(0, 1fr) auto;
			gap: 16px;
			padding-block: 20px 24px;
		}
		.cover {
			grid-column: 1 / -1;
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
	}
	.resume {
		max-width: 560px;
	}
	.resume h2 {
		margin: 0 0 6px;
		font-size: 1.25rem;
	}
	.orders {
		display: grid;
		gap: 8px;
	}
	.option {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		padding: 12px 14px;
		border: 2px solid var(--line);
		border-radius: var(--radius-small);
		background: var(--surface-deep);
		cursor: pointer;
		transition: border-color 0.12s ease;
	}
	.option:hover {
		border-color: var(--surface-3);
	}
	.option:has(input:checked) {
		border-color: var(--accent);
	}
	.option input {
		margin-top: 3px;
		accent-color: var(--accent);
	}
	.option-text {
		display: grid;
		gap: 2px;
	}
	.option-text .muted,
	.bye-note {
		font-size: 0.875rem;
	}
	.bye-note {
		margin: 8px 0 0;
	}
	/* Same spacing as the template form */
	.setup {
		display: grid;
		gap: 20px;
	}
	@media (min-width: 861px) {
		.setup {
			grid-template-columns: minmax(0, 1fr) 340px;
			column-gap: 24px;
			align-items: start;
		}
		.setup > fieldset:first-child {
			grid-column: 1 / -1;
		}
		.setup-items {
			grid-column: 1;
			grid-row: 2;
		}
		.setup-options {
			grid-column: 2;
			grid-row: 2;
		}
	}
	fieldset {
		border: none;
		padding: 0;
		margin: 0;
	}
	legend {
		padding: 0;
		margin-bottom: 6px;
	}
	.back {
		margin: 0 0 12px;
	}
	.save-bar {
		position: sticky;
		bottom: 0;
		/* Above the item cards' number badges and tier labels while scrolling */
		z-index: 5;
		margin: 16px calc(50% - 50vw) 0;
		padding: 12px calc(50vw - 50%);
		border-top: 1px solid var(--line);
		background: var(--surface-deep);
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px 16px;
		flex-wrap: wrap;
	}
	.save-actions {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-left: auto;
	}
	.note {
		margin: 0;
		font-size: 0.875rem;
		flex: 1 1 260px;
	}
	@media (max-width: 640px) {
		/* One row: the text shrinks instead of pushing the button down */
		.setup-bar {
			flex-wrap: nowrap;
		}
		.setup-bar > span {
			min-width: 0;
			font-size: 0.875rem;
		}
		.setup-bar .btn {
			flex: none;
			white-space: nowrap;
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
