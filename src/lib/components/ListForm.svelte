<script lang="ts">
	import { enhance } from "$app/forms";
	import { onMount, untrack } from "svelte";
	import TierEditor from "./TierEditor.svelte";
	import { clearRankDraft, saveRankDraft } from "$lib/drafts";
	import { toastFailure } from "$lib/formErrors.svelte";
	import { LIST_VISIBILITY } from "$lib/visibility";
	import { unrankedIds } from "$lib/tiers";
	import type { ExportOptions, ShareTarget } from "$lib/exportImage";
	import type {
		ListVisibility,
		Placements,
		TemplateItem,
		Tier
	} from "$lib/types";

	let {
		items,
		tiers,
		placements = {},
		title = $bindable(""),
		visibility = $bindable("public"),
		id = undefined,
		metaOutside = false,
		submitLabel = "Save & get link",
		readyNote = "",
		draftKey = null,
		exportInfo = null,
		share = $bindable(null),
		guest = false,
		autoSubmit = false,
		templateTiers = null,
		baseTiers = null,
		unrankableLabel = null
	}: {
		items: TemplateItem[];
		tiers: Tier[];
		placements?: Placements;
		title?: string;
		visibility?: ListVisibility;
		/** The form's id, for title and visibility fields placed outside it (form="…"). */
		id?: string;
		/** The page shows the title and visibility fields itself (bound to `title`, `visibility`). */
		metaOutside?: boolean;
		submitLabel?: string;
		/** Replaces the "done" note when the ranking is finished (e.g. "Lock it in to …"). */
		readyNote?: string;
		/** Template id: keeps an unsaved draft of this ranking in the browser. */
		draftKey?: string | null;
		/** Lets the page show "Share" (copy or download the picture) for the ranking as it is right now. */
		exportInfo?: Pick<
			ExportOptions,
			"author" | "templateTitle" | "link"
		> | null;
		/** Set to what "Share" needs, so the page can show it in its header; null until there is something to share. */
		share?: ShareTarget | null;
		/** Not logged in: saving sends them to log in first (the draft is kept meanwhile). */
		guest?: boolean;
		/** Submit straight away (used when coming back from logging in). */
		autoSubmit?: boolean;
		/** Ranking a template: its tiers as they are now. */
		templateTiers?: Tier[] | null;
		/** The template's tiers when the draft started; when they differ, the ranking can take the new ones. */
		baseTiers?: Tier[] | null;
		/** The template's name for the row of items you can't rank. */
		unrankableLabel?: string | null;
	} = $props();

	let submitting = $state(false);
	let formEl = $state<HTMLFormElement>();
	/** The tier list's items-to-rank tray docks just above the save bar. */
	let saveBarHeight = $state(0);

	// The form owns these after the first render
	let currentTiers = $state<Tier[]>(untrack(() => tiers));
	let currentPlacements = $state<Placements>(untrack(() => placements));
	let currentBase = $state<Tier[] | null>(
		untrack(() => baseTiers ?? templateTiers)
	);
	const tiersOutdated = $derived(
		!!templateTiers &&
			!!currentBase &&
			JSON.stringify(currentBase) !== JSON.stringify(templateTiers)
	);

	const left = $derived(
		unrankedIds(
			items.map((i) => i.id),
			currentPlacements
		).length
	);

	function onEditorChange(t: Tier[], p: Placements) {
		currentTiers = t;
		currentPlacements = p;
	}

	// Keep the draft up to date. Skips the first run, so simply opening the page never
	// overwrites a draft that the page hasn't loaded yet.
	let firstRun = true;
	$effect(() => {
		const draft = {
			title: title,
			visibility: visibility,
			tiers: currentTiers,
			placements: currentPlacements,
			templateTiers: currentBase ?? undefined
		};
		if (firstRun) {
			firstRun = false;
			return;
		}
		if (draftKey) untrack(() => saveRankDraft(draftKey!, draft));
	});

	const exportOptions = $derived<ExportOptions | null>(
		exportInfo
			? {
					...exportInfo,
					title: title.trim() || exportInfo.templateTitle,
					tiers: currentTiers,
					placements: currentPlacements,
					items
				}
			: null
	);

	$effect(() => {
		share = exportOptions
			? {
					options: exportOptions,
					noLinkHint: "Save your ranking to get a link to share.",
					done: left === 0
				}
			: null;
	});

	onMount(() => {
		if (autoSubmit) formEl?.requestSubmit();
	});
</script>

<form
	method="POST"
	{id}
	bind:this={formEl}
	style:--save-bar-h="{saveBarHeight}px"
	use:enhance={() => {
		submitting = true;
		return async ({ result, update }) => {
			// Saved for real: the draft isn't needed any more
			if (
				draftKey &&
				result.type === "redirect" &&
				result.location.startsWith("/lists/")
			) {
				clearRankDraft(draftKey);
			}
			toastFailure(result);
			await update({ reset: false });
			submitting = false;
		};
	}}
>
	{#if !metaOutside}
		<div class="meta-fields">
			<div class="field">
				<label for="list-title">Title</label>
				<input
					id="list-title"
					name="title"
					type="text"
					required
					maxlength="100"
					bind:value={title}
				/>
			</div>
			<div class="field">
				<label for="visibility">Who can see it?</label>
				<select id="visibility" name="visibility" bind:value={visibility}>
					{#each LIST_VISIBILITY as v (v.value)}<option value={v.value}
							>{v.label}</option
						>{/each}
				</select>
			</div>
		</div>
	{/if}

	<TierEditor
		{items}
		initialTiers={tiers}
		initialPlacements={placements}
		onchange={onEditorChange}
		{templateTiers}
		outdated={tiersOutdated}
		ontemplatetiers={() => (currentBase = templateTiers)}
		{unrankableLabel}
	/>

	<div class="save-bar" bind:offsetHeight={saveBarHeight}>
		<p class="muted guest-note">
			{left
				? `${left} ${left === 1 ? "item" : "items"} left to rank`
				: "Everything is ranked"}{#if guest}. Log in or sign up to lock it in;
				your ranking is kept while you do.{:else if !left && readyNote}. {readyNote}{/if}
		</p>
		<div class="save-actions">
			<button class="btn" type="submit" disabled={submitting}>
				{submitting ? (guest ? "One moment…" : "Saving…") : submitLabel}
			</button>
		</div>
	</div>
</form>

<style>
	.meta-fields {
		display: grid;
		grid-template-columns: 2fr 1fr;
		gap: 12px;
		margin-bottom: 20px;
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
		justify-content: flex-end;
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
	.guest-note {
		margin: 0;
		font-size: 0.875rem;
		flex: 1 1 260px;
	}
	@media (max-width: 640px) {
		.meta-fields {
			grid-template-columns: 1fr;
		}
	}
	/* Phones: the tray already shows what's left, and the login popup explains
	   saving, so the button gets the whole bar */
	@media (max-width: 560px) {
		.guest-note {
			display: none;
		}
		.save-actions {
			flex: 1 1 100%;
			margin-left: 0;
		}
		.save-actions .btn {
			flex: 1;
		}
	}
</style>
