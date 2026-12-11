<script lang="ts">
	import { enhance } from "$app/forms";
	import { onMount, untrack } from "svelte";
	import BlindEditor from "./BlindEditor.svelte";
	import type { ExportOptions, ShareTarget } from "$lib/exportImage";
	import { isDone, type BlindState } from "$lib/blind";
	import { clearRankDraft, saveRankDraft } from "$lib/drafts";
	import { showError, toastFailure } from "$lib/formErrors.svelte";
	import { LIST_VISIBILITY } from "$lib/visibility";
	import type { ListVisibility, TemplateItem } from "$lib/types";

	/**
	 * Filling out a blind ranking and saving it (the blind version of ListForm).
	 * Keeps a draft in the browser while you go, including the order the items are shown in,
	 * so a refresh doesn't deal a new order. Works without an account until saving.
	 */
	let {
		items,
		shuffled,
		blind = null,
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
		share = $bindable(null)
	}: {
		items: TemplateItem[];
		/** Deal the items in a random order (the template's order setting). */
		shuffled: boolean;
		/** A ranking in progress, from a draft. */
		blind?: BlindState | null;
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
		/** Not logged in: saving sends them to log in first (the draft is kept meanwhile). */
		guest?: boolean;
		/** Submit straight away (used when coming back from logging in). */
		autoSubmit?: boolean;
		/** Lets the page show "Share" (copy or download a picture of the top list) once it's done. */
		exportInfo?: Pick<
			ExportOptions,
			"author" | "templateTitle" | "link"
		> | null;
		/** Set to what "Share" needs, so the page can show it in its header; null until it's done. */
		share?: ShareTarget | null;
	} = $props();

	let submitting = $state(false);
	let formEl = $state<HTMLFormElement>();

	// The form owns this after the first render
	let ranking = $state.raw<BlindState | null>(untrack(() => blind));

	const complete = $derived(!!ranking && isDone(ranking));
	const exportOptions = $derived<ExportOptions | null>(
		exportInfo && ranking
			? {
					...exportInfo,
					title: title.trim() || exportInfo.templateTitle,
					tiers: [],
					placements: {},
					items,
					blind: { slots: ranking.slots }
				}
			: null
	);

	$effect(() => {
		share =
			exportOptions && complete
				? {
						options: exportOptions,
						noLinkHint: "Save your blind ranking to get a link to share."
					}
				: null;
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
			blind: ranking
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
			showError("Fill every spot first.");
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
		value={JSON.stringify(ranking?.slots ?? [])}
	/>

	{#if !metaOutside}
		<div class="meta-fields">
			<div class="field">
				<label for="blind-title">Title</label>
				<input
					id="blind-title"
					name="title"
					type="text"
					required
					maxlength="100"
					bind:value={title}
				/>
			</div>
			<div class="field">
				<label for="blind-visibility">Who can see it?</label>
				<select id="blind-visibility" name="visibility" bind:value={visibility}>
					{#each LIST_VISIBILITY as v (v.value)}<option value={v.value}
							>{v.label}</option
						>{/each}
				</select>
			</div>
		</div>
	{/if}

	<BlindEditor
		{items}
		{shuffled}
		initial={blind}
		onchange={(s) => (ranking = s)}
	/>

	<div class="save-bar">
		<p class="muted note">
			{#if !complete}
				Fill every spot to save your ranking.
			{:else if guest}
				Log in or sign up to lock it in. Your ranking is kept while you do.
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
		.meta-fields {
			grid-template-columns: 1fr;
		}
	}
</style>
