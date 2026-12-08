<script lang="ts">
	import { setAuthPreview } from "$lib/authDialog.svelte";
	import { formatNoun } from "$lib/formats";
	import { imageUrl } from "$lib/images";
	import { onMount, untrack } from "svelte";
	import { page } from "$app/state";
	import BlindForm from "$lib/components/BlindForm.svelte";
	import BracketForm from "$lib/components/BracketForm.svelte";
	import { restoreBlind } from "$lib/blind";
	import ListForm from "$lib/components/ListForm.svelte";
	import RankHead from "$lib/components/RankHead.svelte";
	import type { ListVisibility } from "$lib/types";
	import { hasPlacements, loadRankDraft, type RankDraft } from "$lib/drafts";
	import type { ShareTarget } from "$lib/exportImage";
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

	// Shown in the header, sent with the form (form="rank-form")
	let title = $state(untrack(() => defaultTitle));
	let visibility = $state<ListVisibility>("public");

	// An unsaved ranking from earlier (browser storage only exists in the browser, so read it after load)
	let share = $state<ShareTarget | null>(null);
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

	onMount(() => {
		const saved = loadRankDraft(data.template.id);
		if (!saved) return;
		// Logged in since the draft was made: swap the "My … ranking" title for the username one
		if (saved.title === guestTitle && data.username) saved.title = defaultTitle;
		draft = saved;
		title = saved.title || defaultTitle;
		visibility = saved.visibility ?? "public";
		// Back from logging in after pressing "Save & share": finish saving straight away
		autoSubmit = !!data.user && page.url.searchParams.get("resume") === "1";
	});
</script>

<svelte:head
	><title>Rank: {data.template.title} · Hear Me Out</title></svelte:head
>

<RankHead
	back={{ href: `/templates/${data.template.id}`, label: data.template.title }}
	formId="rank-form"
	bind:title
	bind:visibility
	{share}
>
	{#snippet side()}
		{#if data.user?.id === data.template.owner_id}
			<a
				class="btn btn-secondary btn-small"
				href="/templates/{data.template.id}/edit">Add or change items</a
			>
		{/if}
	{/snippet}
</RankHead>

{#if autoSubmit && !form}
	<p class="form-success" role="status">Welcome back! Saving your ranking…</p>
{:else if draft && draftHasWork(draft) && !form?.error}
	<p class="muted restored">Picked up where you left off.</p>
{/if}

<!-- Re-created once a draft is found, so the editor starts from it -->
{#key draft}
	{#if isBracket && data.template.bracket_seed}
		<BracketForm
			items={data.items}
			seed={data.template.bracket_seed}
			picks={draft?.picks ?? null}
			bind:title
			bind:visibility
			bind:share
			id="rank-form"
			metaOutside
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
			bind:title
			bind:visibility
			bind:share
			id="rank-form"
			metaOutside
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
			items={data.items}
			tiers={draft?.tiers ?? data.template.default_tiers}
			placements={draft?.placements ?? {}}
			bind:title
			bind:visibility
			bind:share
			id="rank-form"
			metaOutside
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
	.restored {
		margin: 0 0 12px;
		font-size: 0.875rem;
	}
</style>
