<script lang="ts">
	import { imageUrl } from "$lib/images";
	import { setAuthPreview } from "$lib/authDialog.svelte";
	import { enhance } from "$app/forms";
	import { page } from "$app/state";
	import { onDestroy, onMount, tick } from "svelte";
	import BlindEditor from "$lib/components/BlindEditor.svelte";
	import KothEditor from "$lib/components/KothEditor.svelte";
	import { kothExtras } from "$lib/exportImage";
	import {
		isDone as kothIsDone,
		MAX_KOTH_ITEMS,
		MIN_KOTH_ITEMS,
		restoreKoth,
		type KothState
	} from "$lib/koth";
	import BracketEditor from "$lib/components/BracketEditor.svelte";
	import ExportImage from "$lib/components/ExportImage.svelte";
	import ItemsEditor from "$lib/components/ItemsEditor.svelte";
	import FormatPicker from "$lib/components/FormatPicker.svelte";
	import HeadBand from "$lib/components/HeadBand.svelte";
	import SocialMeta from "$lib/components/SocialMeta.svelte";
	import TierFold from "$lib/components/TierFold.svelte";
	import TierEditor from "$lib/components/TierEditor.svelte";
	import { showError, toastFormError } from "$lib/formErrors.svelte";
	import {
		appendItemsToForm,
		dropPictures,
		MAX_ITEMS,
		type EditableItem
	} from "$lib/items";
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
	import {
		DEFAULT_UNRANKABLE_LABEL,
		UNRANKABLE,
		defaultTiers
	} from "$lib/tiers";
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
	let unrankableLabel = $state(DEFAULT_UNRANKABLE_LABEL);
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
	const isKoth = $derived(format === "koth");
	// King of the hill: the order and winners so far (with item keys); null = not started
	let koth = $state.raw<KothState | null>(null);
	const kothDone = $derived(!!koth && kothIsDone(koth));
	const maxItems = $derived(
		isBracket
			? MAX_BRACKET_ITEMS
			: isBlind
				? MAX_BLIND_ITEMS
				: isKoth
					? MAX_KOTH_ITEMS
					: MAX_ITEMS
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
	/** The tier list's items-to-rank tray docks just above the save bar. */
	let saveBarHeight = $state(0);
	let submitting = $state(false);
	let status = $state<string | null>(null);
	let templateBtn = $state<HTMLButtonElement>();
	const ready = $derived(
		!(isBracket && !bracketDone) &&
			!(isBlind && !blindDone) &&
			!(isKoth && !kothDone)
	);
	let makingTemplate = $state(false);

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
		unrankableLabel = draft.unrankableLabel ?? DEFAULT_UNRANKABLE_LABEL;
		placements = draft.placements;
		format = draft.format ?? "tier_list";
		bracketOrder = draft.bracketOrder ?? "shuffled";
		seed = draft.seed ?? null;
		picks = draft.picks ?? [];
		blind = draft.blind ?? null;
		koth = draft.koth ?? null;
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
		// The front page links straight to a format, like ?format=bracket
		const wanted = page.url.searchParams.get("format");
		format =
			wanted === "bracket" || wanted === "blind" || wanted === "koth"
				? wanted
				: "tier_list";
		// Named at the start if you like; left empty, it gets the suggested name when ranking
		title = "";
		visibility = "unlisted";
		tiers = defaultTiers();
		unrankableLabel = DEFAULT_UNRANKABLE_LABEL;
		placements = {};
		items = [];
		bracketOrder = "shuffled";
		seed = null;
		picks = [];
		blind = null;
		koth = null;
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
		const resumeWith = page.url.searchParams.get("resume");
		const resume = resumeWith === "1" || resumeWith === "template";
		if (draft && resume && data.user) {
			// Back from logging in after pressing "Save & share": finish saving straight away
			if (
				draft.title === "My tier list" ||
				draft.title === "My bracket" ||
				draft.title === "My blind ranking" ||
				draft.title === "My king of the hill"
			)
				draft.title = titleFor(draft.format ?? "tier_list");
			restore(draft);
			await tick();
			formEl?.requestSubmit(
				resumeWith === "template" ? templateBtn : undefined
			);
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
			unrankableLabel,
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
			blind,
			koth
		};
	}
	$effect(() => {
		if (phase !== "edit") return;
		// Read everything that should trigger a save
		void [
			title,
			visibility,
			unrankableLabel,
			JSON.stringify(tiers),
			JSON.stringify(placements)
		];
		void [format, bracketOrder, seed, picks, blind, koth];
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
			[...tiers.map((t) => t.id), UNRANKABLE].map((id) => [
				id,
				(placements[id] ?? []).filter((k) => keys.has(k))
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
		} else if (isKoth) {
			if (items.length < MIN_KOTH_ITEMS)
				return showError(
					`King of the hill needs at least ${MIN_KOTH_ITEMS} items.`
				);
			// Keep a run in progress only if the items are still the same
			if (
				koth &&
				!restoreKoth(
					koth,
					items.map((i) => i.key)
				)
			)
				koth = null;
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

	// Tier lists can be shared as they are; the other formats once they're done
	const canShare = $derived(
		mode === "rank" &&
			(isBracket ? bracketDone : isBlind ? blindDone : isKoth ? kothDone : true)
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
		blind: isBlind && blind ? { slots: blind.slots } : undefined,
		koth: isKoth && koth ? { run: koth, reigns: true, takes: null } : undefined
	});
</script>

<SocialMeta
	title="Make a quick tier list"
	description="Drop in some pictures or names, rank them, and save it as an image. No account needed."
/>

<HeadBand
	cover={items.slice(0, 4).map((i) => i.preview ?? null)}
	coverChip={mode === "setup" && phase === "edit"
		? "From your first 4 items"
		: null}
	back={phase === "edit" && mode === "rank"
		? { label: "Back to setup", onclick: backToSetup, disabled: submitting }
		: null}
	compact={isKoth && mode === "rank" && !!koth?.winners.length && !kothDone
		? title.trim() || defaultTitle
		: null}
	kicker={isBracket
		? "Quick bracket"
		: isBlind
			? "Quick blind ranking"
			: isKoth
				? "Quick king of the hill"
				: "Quick tier list"}
>
	{#if phase === "edit" && mode === "setup"}
		<label class="visually-hidden" for="quick-name">Name</label>
		<input
			class="title-input"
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
			class="title-input"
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
	<p class="lead">
		{#if mode === "rank" && isBlind}
			Place each item without knowing what comes next.
		{:else if mode === "rank" && isBracket}
			Pick the winner of each match.
		{:else if mode === "rank" && isKoth}
			Keep your king or crown the challenger, until one king is left.
		{:else if mode === "rank"}
			Drag the items into the tiers.
		{:else if phase === "edit"}
			Left empty, it’s called “{defaultTitle}”.
		{/if}
		{data.user
			? "Save it to get a link."
			: "No account needed. Save it as an image, or log in to get a link."}
	</p>
	{#snippet actions()}
		{#if phase === "edit" && items.length}
			{#if canShare}<ExportImage
					options={exportOptions}
					noLinkHint={`Save your ${nounFor(format)} to get a link to share.`}
					extras={isKoth ? kothExtras(false) : []}
				/>{/if}
			<button
				type="button"
				class="link-button muted start-over"
				onclick={() => startOverDialog?.open()}>Start over</button
			>
		{/if}
	{/snippet}
</HeadBand>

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
				{:else if isKoth}
					<fieldset class="field">
						<legend class="field-label">King of the hill</legend>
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
										>The challengers come in a random order.</span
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
										>The first item is the first king, then the rest of the list
										challenges it.</span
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
		<form
			id="quick-form"
			method="POST"
			bind:this={formEl}
			style:--save-bar-h="{saveBarHeight}px"
			use:enhance={async ({ formData, cancel, submitter }) => {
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
				if (isKoth && !kothDone) {
					showError("Pick a winner in every match first.");
					cancel();
					return;
				}
				submitting = true;
				makingTemplate = submitter === templateBtn;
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
					if (result.type === "failure")
						dropPictures(items, result.data?.blocked);
					await update({ reset: false });
					submitting = false;
					makingTemplate = false;
					status = null;
				};
			}}
		>
			<input type="hidden" name="format" value={format} />
			<input type="hidden" name="unrankable_label" value={unrankableLabel} />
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
			{:else if isKoth}
				<input type="hidden" name="bracket_order" value={bracketOrder} />
				<input
					type="hidden"
					name="picks"
					value={JSON.stringify(koth?.winners ?? [])}
				/>
				<input
					type="hidden"
					name="run_order"
					value={JSON.stringify(koth?.order ?? [])}
				/>
				<input type="hidden" name="tiers" value={JSON.stringify(tiers)} />
				{#key boardKey}
					<KothEditor
						items={boardItems}
						shuffled={bracketOrder !== "ordered"}
						initial={koth}
						onchange={(s) => (koth = s)}
					/>
				{/key}
			{:else}
				{#key boardKey}
					<TierEditor
						items={boardItems}
						initialTiers={tiers}
						initialPlacements={placements}
						onchange={onBoardChange}
						{unrankableLabel}
					/>
				{/key}
			{/if}

			<div class="save-bar" bind:offsetHeight={saveBarHeight}>
				{#if !data.user}
					<p class="muted note">
						Log in or sign up to save it or make it a template. Your
						{nounFor(format)} is kept while you do.
					</p>
				{/if}
				<div class="save-actions">
					<button
						class="btn btn-secondary"
						type="submit"
						name="make_template"
						value="1"
						bind:this={templateBtn}
						disabled={submitting || !ready}
					>
						{makingTemplate ? (status ?? "One moment…") : "Make it a template"}
					</button>
					<button class="btn" type="submit" disabled={submitting || !ready}>
						{!makingTemplate && submitting
							? (status ?? "One moment…")
							: data.user
								? "Save & get link"
								: "Save & share"}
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
	@media (max-width: 560px) {
		.note {
			display: none;
		}
		.save-actions {
			flex: 1 1 100%;
		}
		.save-actions .btn {
			flex: 1;
			padding-inline: 12px;
			white-space: nowrap;
		}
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
