<script lang="ts">
	import { setAuthPreview } from "$lib/authDialog.svelte";
	import { formatNoun } from "$lib/formats";
	import { imageUrl } from "$lib/images";
	import { onMount, untrack } from "svelte";
	import { LIST_VISIBILITY } from "$lib/visibility";
	import type { ListVisibility } from "$lib/types";
	import { page } from "$app/state";
	import BlindForm from "$lib/components/BlindForm.svelte";
	import BracketForm from "$lib/components/BracketForm.svelte";
	import { restoreBlind } from "$lib/blind";
	import ListForm from "$lib/components/ListForm.svelte";
	import { hasPlacements, loadRankDraft, type RankDraft } from "$lib/drafts";
	import type { ActionData, PageData } from "./$types";

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const isBracket = $derived(data.template.format === "bracket");
	$effect(() =>
		setAuthPreview(
			formatNoun(data.template.format),
			data.items.map((i) => ({
				label: i.label,
				src: imageUrl(i.image_path)
			}))
		)
	);
	const isBlind = $derived(data.template.format === "blind");
	/** Whether the draft has any of your own picks in it (byes don't count). */
	const draftHasWork = (d: RankDraft) =>
		isBracket
			? (d.picks ?? []).filter(Boolean).length >
				(data.template.bracket_seed ?? []).filter((s) => s === null).length
			: isBlind
				? !!d.blind
				: hasPlacements(d.placements);

	const guestTitle = $derived(
		`My ${data.template.title} ranking`.slice(0, 100)
	);
	const defaultTitle = $derived(
		data.username
			? `${data.username}’s ${data.template.title}`.slice(0, 100)
			: guestTitle
	);

	// An unsaved ranking from earlier (browser storage only exists in the browser, so read it after load)
	let draft = $state.raw<RankDraft | null>(null);
	let autoSubmit = $state(false);
	/** A blind ranking in progress from the draft, if it still fits the items. */
	const draftBlind = $derived(
		draft?.blind
			? restoreBlind(
					draft.blind,
					data.items.map((i) => i.id)
				)
			: null
	);

	// Tier lists and brackets: the title and who can see it sit in the header, next to "Your …"
	let listTitle = $state(untrack(() => defaultTitle));
	let listVisibility = $state<ListVisibility>("public");

	onMount(() => {
		const saved = loadRankDraft(data.template.id);
		if (!saved) return;
		// Logged in since the draft was made: swap the "My … ranking" title for the username one
		if (saved.title === guestTitle && data.username) saved.title = defaultTitle;
		listTitle = saved.title;
		listVisibility = saved.visibility;
		draft = saved;
		// Back from logging in after pressing "Save & share": finish saving straight away
		autoSubmit = !!data.user && page.url.searchParams.get("resume") === "1";
	});
</script>

<svelte:head
	><title>Rank: {data.template.title} · Hear Me Out</title></svelte:head
>

<header class="band band-top page-head">
	<div>
		<p class="muted back">
			<a href="/templates/{data.template.id}">← {data.template.title}</a>
		</p>
		<h1>
			{isBracket
				? "Your bracket"
				: isBlind
					? "Your blind ranking"
					: "Your ranking"}
		</h1>
	</div>
	<div class="head-side">
		{#if !isBlind}
			<div class="meta-fields">
				<div class="field">
					<label for="list-title">Title</label>
					<input
						id="list-title"
						form="rank-form"
						name="title"
						type="text"
						required
						maxlength="100"
						bind:value={listTitle}
					/>
				</div>
				<div class="field">
					<label for="list-visibility">Who can see it?</label>
					<select
						id="list-visibility"
						form="rank-form"
						name="visibility"
						bind:value={listVisibility}
					>
						{#each LIST_VISIBILITY as v (v.value)}<option value={v.value}
								>{v.label}</option
							>{/each}
					</select>
				</div>
			</div>
		{/if}
		{#if data.user?.id === data.template.owner_id}
			<a
				class="btn btn-secondary btn-small"
				href="/templates/{data.template.id}/edit">Add or change items</a
			>
		{/if}
	</div>
</header>

{#if autoSubmit && !form}
	<p class="form-success" role="status">Welcome back! Saving your ranking…</p>
{:else if draft && draftHasWork(draft) && !form?.error}
	<p class="muted restored">Picked up where you left off.</p>
{/if}

<!-- Re-created once a draft is found, so the editor starts from it -->
{#key draft}
	{#if isBracket && data.template.bracket_seed}
		<BracketForm
			id="rank-form"
			metaOutside
			items={data.items}
			seed={data.template.bracket_seed}
			picks={draft?.picks ?? null}
			bind:title={listTitle}
			bind:visibility={listVisibility}
			draftKey={data.template.id}
			guest={!data.user}
			submitLabel={data.user ? "Save & get link" : "Save & share"}
			{autoSubmit}
			exportInfo={{
				author: data.username ?? "",
				templateTitle: data.template.title,
				link: `${page.url.host}/templates/${data.template.id}`
			}}
		/>
	{:else if isBlind}
		<BlindForm
			items={data.items}
			shuffled={data.template.bracket_order !== "ordered"}
			blind={draftBlind}
			title={draft?.title ?? defaultTitle}
			visibility={draft?.visibility ?? "public"}
			draftKey={data.template.id}
			guest={!data.user}
			submitLabel={data.user ? "Save & get link" : "Save & share"}
			{autoSubmit}
			exportInfo={{
				author: data.username ?? "",
				templateTitle: data.template.title,
				link: `${page.url.host}/templates/${data.template.id}`
			}}
		/>
	{:else}
		<ListForm
			id="rank-form"
			metaOutside
			items={data.items}
			tiers={draft?.tiers ?? data.template.default_tiers}
			placements={draft?.placements ?? {}}
			bind:title={listTitle}
			bind:visibility={listVisibility}
			draftKey={data.template.id}
			guest={!data.user}
			submitLabel={data.user ? "Save & get link" : "Save & share"}
			{autoSubmit}
			exportInfo={{
				author: data.username ?? "",
				templateTitle: data.template.title,
				link: `${page.url.host}/templates/${data.template.id}`
			}}
		/>
	{/if}
{/key}

<style>
	.head-side {
		display: flex;
		align-items: flex-end;
		gap: 12px;
		flex-wrap: wrap;
	}
	.meta-fields {
		display: grid;
		grid-template-columns: minmax(200px, 280px) minmax(160px, 250px);
		gap: 12px;
	}
	.meta-fields label {
		font-size: 0.8125rem;
	}
	.meta-fields input,
	.meta-fields select {
		min-height: 40px;
	}
	@media (max-width: 640px) {
		.head-side,
		.meta-fields {
			width: 100%;
		}
		.meta-fields {
			grid-template-columns: 1fr;
		}
	}
	.restored {
		margin: 0 0 12px;
		font-size: 0.875rem;
	}
</style>
