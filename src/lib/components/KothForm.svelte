<script lang="ts">
	import { enhance } from "$app/forms";
	import { onMount, untrack } from "svelte";
	import KothEditor from "./KothEditor.svelte";
	import type { ExportOptions, ShareTarget } from "$lib/exportImage";
	import {
		isDone,
		kothHotTakes,
		MIN_OTHER_RUNS,
		type KothRanks,
		type KothState
	} from "$lib/koth";
	import { kothExtras } from "$lib/exportImage";
	import { clearRankDraft, saveRankDraft } from "$lib/drafts";
	import { showError, toastFailure } from "$lib/formErrors.svelte";
	import { LIST_VISIBILITY } from "$lib/visibility";
	import type { ListVisibility, TemplateItem } from "$lib/types";

	/**
	 * Playing king of the hill and saving the run (the king of the hill version of ListForm).
	 * Keeps a draft in the browser while you go, including the order the items come in,
	 * so a refresh doesn't deal a new order. Works without an account until saving.
	 */
	let {
		items,
		shuffled,
		koth = null,
		ranks = null,
		title = $bindable(""),
		visibility = $bindable("public"),
		id = undefined,
		metaOutside = false,
		submitLabel = "Save & get link",
		readyNote = "",
		draftKey = null,
		guest = false,
		autoSubmit = false,
		exportInfo = null,
		share = $bindable(null),
		started = $bindable(false)
	}: {
		items: TemplateItem[];
		/** Deal the items in a random order (the template's order setting). */
		shuffled: boolean;
		/** A run in progress, from a draft. */
		koth?: KothState | null;
		/** Everyone's leaderboard places, for the hottest takes at the end. */
		ranks?: KothRanks | null;
		title?: string;
		visibility?: ListVisibility;
		/** The form's id, for title and visibility fields placed outside it (form="…"). */
		id?: string;
		/** The page shows the title and visibility fields itself (bound to `title`, `visibility`). */
		metaOutside?: boolean;
		submitLabel?: string;
		/** Replaces the "done" note when the ranking is finished (e.g. "Lock it in to …"). */
		readyNote?: string;
		/** Template id: keeps an unsaved draft of this run in the browser. */
		draftKey?: string | null;
		/** Not logged in: saving sends them to log in first (the draft is kept meanwhile). */
		guest?: boolean;
		/** Submit straight away (used when coming back from logging in). */
		autoSubmit?: boolean;
		/** Lets the page show "Share" (a picture of the king and the reigns) once it's done. */
		exportInfo?: Pick<
			ExportOptions,
			"author" | "templateTitle" | "link"
		> | null;
		/** Set to what "Share" needs, so the page can show it in its header; null until it's done. */
		share?: ShareTarget | null;
		/** True once a match is picked and until the run is done (the page slims its header). */
		started?: boolean;
	} = $props();

	let submitting = $state(false);
	let formEl = $state<HTMLFormElement>();

	// The form owns this after the first render
	let run = $state.raw<KothState | null>(untrack(() => koth));

	const complete = $derived(!!run && isDone(run));
	const takes = $derived(
		complete && run && ranks && ranks.runs >= MIN_OTHER_RUNS
			? kothHotTakes(run, ranks)
			: []
	);
	$effect(() => {
		share =
			exportInfo && run && complete
				? {
						options: {
							...exportInfo,
							title: title.trim() || exportInfo.templateTitle,
							tiers: [],
							placements: {},
							items,
							koth: { run, reigns: true, takes }
						},
						noLinkHint: "Save your king of the hill to get a link to share.",
						extras: kothExtras(takes.length > 0)
					}
				: null;
	});
	$effect(() => {
		started = !!run && run.winners.length > 0 && !complete;
	});

	// Keep the draft up to date. Skips the first run, so simply opening the page never
	// overwrites a draft that the page hasn't loaded yet.
	let firstRun = true;
	$effect(() => {
		const draft = {
			title: title,
			visibility: visibility,
			tiers: [],
			placements: {},
			koth: run
		};
		if (firstRun) {
			firstRun = false;
			return;
		}
		if (draftKey) untrack(() => saveRankDraft(draftKey!, draft));
	});

	onMount(() => {
		if (autoSubmit && complete) formEl?.requestSubmit();
	});
</script>

<form
	method="POST"
	{id}
	bind:this={formEl}
	use:enhance={({ cancel }) => {
		if (!complete) {
			showError("Pick a winner in every match first.");
			cancel();
			return;
		}
		submitting = true;
		return async ({ result, update }) => {
			toastFailure(result);
			// Saved for real: the draft isn't needed any more
			if (
				draftKey &&
				result.type === "redirect" &&
				result.location.startsWith("/lists/")
			) {
				clearRankDraft(draftKey);
			}
			await update({ reset: false });
			submitting = false;
		};
	}}
>
	<input
		type="hidden"
		name="picks"
		value={JSON.stringify(run?.winners ?? [])}
	/>
	<input
		type="hidden"
		name="run_order"
		value={JSON.stringify(run?.order ?? [])}
	/>

	{#if !metaOutside}
		<div class="meta-fields">
			<div class="field">
				<label for="koth-title">Title</label>
				<input
					id="koth-title"
					name="title"
					type="text"
					required
					maxlength="100"
					bind:value={title}
				/>
			</div>
			<div class="field">
				<label for="koth-visibility">Who can see it?</label>
				<select id="koth-visibility" name="visibility" bind:value={visibility}>
					{#each LIST_VISIBILITY as v (v.value)}<option value={v.value}
							>{v.label}</option
						>{/each}
				</select>
			</div>
		</div>
	{/if}

	<KothEditor
		{items}
		{shuffled}
		initial={koth}
		{ranks}
		onchange={(s) => (run = s)}
	/>

	<div class="save-bar">
		<p class="muted note" class:waiting={!complete}>
			{#if !complete}
				Pick all {Math.max(0, items.length - 1)} matches to save.
			{:else if guest}
				Log in or sign up to lock it in. Your run is kept while you do.
			{:else}
				Done! {readyNote || "Save to get a link to share."}
			{/if}
		</p>
		<button class="btn" type="submit" disabled={submitting || !complete}>
			{submitting ? (guest ? "One moment…" : "Saving…") : submitLabel}
		</button>
	</div>
</form>

<style>
	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 20px;
	}
	.meta-fields {
		display: grid;
		grid-template-columns: 2fr 1fr;
		gap: 12px;
	}
	.save-bar {
		position: sticky;
		bottom: 0;
		/* Above the item cards' number badges and tier labels while scrolling */
		z-index: 5;
		margin-inline: calc(50% - 50vw);
		padding: 12px calc(50vw - 50%);
		border-top: 1px solid var(--line);
		background: var(--surface-deep);
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 12px 16px;
		flex-wrap: wrap;
	}
	.note {
		margin: 0;
		font-size: 0.875rem;
		flex: 1 1 240px;
	}
	@media (max-width: 640px) {
		/* The disabled button says enough; it keeps the bar short while swiping */
		.note.waiting {
			display: none;
		}
		.meta-fields {
			grid-template-columns: 1fr;
		}
	}
</style>
