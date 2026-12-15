<script lang="ts">
	import { setAuthPreview } from "$lib/authDialog.svelte";
	import { formatLabel, formatNoun } from "$lib/formats";
	import { imageUrl } from "$lib/images";
	import { onMount, untrack } from "svelte";
	import { page } from "$app/state";
	import BlindForm from "$lib/components/BlindForm.svelte";
	import BracketForm from "$lib/components/BracketForm.svelte";
	import KothForm from "$lib/components/KothForm.svelte";
	import { restoreKoth } from "$lib/koth";
	import { restoreBlind } from "$lib/blind";
	import ListForm from "$lib/components/ListForm.svelte";
	import RankHead from "$lib/components/RankHead.svelte";
	import ReplayDialog from "$lib/components/ReplayDialog.svelte";
	import { goto } from "$app/navigation";
	import type { ListVisibility } from "$lib/types";
	import { clearRankDraft, loadRankDraft, type RankDraft } from "$lib/drafts";
	import type { ShareTarget } from "$lib/exportImage";
	import { deserialize } from "$app/forms";
	import { toast } from "$lib/toast.svelte";
	import { toastFailure } from "$lib/formErrors.svelte";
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
	const isKoth = $derived(data.template.format === "koth");
	// A quick list's template is named after its maker ("Glaxer’s king of the hill"), so
	// that name comes off before adding the ranker's own
	const baseTitle = $derived(
		data.template.is_quick
			? data.template.title.replace(/^\S+[’']s /, "")
			: data.template.title
	);
	const guestTitle = $derived(`My ${baseTitle} ranking`.slice(0, 100));
	const defaultTitle = $derived(
		data.username ? `${data.username}’s ${baseTitle}`.slice(0, 100) : guestTitle
	);

	// Shown in the header, sent with the form (form="rank-form")
	let title = $state(untrack(() => defaultTitle));
	let visibility = $state<ListVisibility>("public");

	// An unsaved ranking from earlier (browser storage only exists in the browser, so read it after load)
	let share = $state<ShareTarget | null>(null);
	let kothStarted = $state(false);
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

	/** A king of the hill run in progress from the draft, if it still fits the items. */
	const draftKoth = $derived(
		draft?.koth
			? restoreKoth(
					draft.koth,
					data.items.map((i) => i.id)
				)
			: null
	);

	const noun = $derived(isKoth ? "run" : isBracket ? "bracket" : "ranking");
	const readyNote =
		"Lock it in to count in the verdict and compare with everyone else.";

	/** Saves the ranking without leaving the page, for copying or downloading it from Share. */
	async function saveForShare(): Promise<string | null> {
		const form = document.getElementById("rank-form");
		if (!(form instanceof HTMLFormElement)) return null;
		try {
			const response = await fetch(form.action, {
				method: "POST",
				body: new FormData(form),
				headers: { "x-sveltekit-action": "true" }
			});
			const result = deserialize(await response.text());
			if (
				result.type !== "redirect" ||
				!result.location.startsWith("/lists/")
			) {
				toastFailure(result);
				return null;
			}
			clearRankDraft(data.template.id);
			const path = result.location.split("?")[0];
			toast(
				visibility === "private"
					? `Your ${noun} is private, so only you can see it.`
					: visibility === "unlisted"
						? `Your ${noun} counts in the verdict. Only people with the link can see it.`
						: `Your ${noun} counts in the verdict. It’s public.`,
				"success",
				6000,
				"Saved",
				{ label: "Change", href: `${path}/edit` }
			);
			return path;
		} catch {
			toast(`Couldn’t save your ${noun}. Please try again.`, "error");
			return null;
		}
	}

	// Logged in: copying or downloading from Share saves the finished ranking first
	const headShare = $derived<ShareTarget | null>(
		share && data.user && share.done !== false
			? {
					...share,
					save: { run: saveForShare, link: visibility !== "private" }
				}
			: share
	);

	let replayDialog = $state<ReturnType<typeof ReplayDialog>>();

	onMount(() => {
		const saved = loadRankDraft(data.template.id);
		// Came here some other way than "Play again", with a run already saved: ask first.
		// A run you already started again (a draft) just carries on.
		if (data.own && !saved && !page.url.searchParams.has("again"))
			replayDialog?.open();
		if (!saved) return;
		// Logged in since the draft was made: swap the "My … ranking" title for the username one
		if (saved.title === guestTitle && data.username) saved.title = defaultTitle;
		draft = saved;
		title = saved.title || defaultTitle;
		visibility = saved.visibility ?? "public";
		// Back from logging in after pressing "Lock it in": finish saving straight away
		autoSubmit = !!data.user && page.url.searchParams.get("resume") === "1";
	});
</script>

<svelte:head
	><title>Rank: {data.template.title} · Hear Me Out</title></svelte:head
>

<RankHead
	back={{ href: `/templates/${data.template.id}`, label: data.template.title }}
	kicker={formatLabel(data.template.format)}
	cover={data.items.slice(0, 4).map((i) => imageUrl(i.image_path))}
	formId="rank-form"
	bind:title
	bind:visibility
	share={headShare}
	compact={kothStarted}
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

{#if data.own && (isKoth || isBlind)}
	<ReplayDialog
		bind:this={replayDialog}
		own={data.own}
		templateId={data.template.id}
		koth={isKoth}
		onkeep={() => goto(`/templates/${data.template.id}`)}
	/>
{/if}

{#if autoSubmit && !form}
	<p class="form-success" role="status">Welcome back! Saving your ranking…</p>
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
			submitLabel="Lock it in"
			{readyNote}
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
			submitLabel="Lock it in"
			{readyNote}
			{autoSubmit}
			exportInfo={{
				author: data.username ?? "",
				templateTitle: data.template.title,
				link: `${page.url.host}/templates/${data.template.id}`
			}}
		/>
	{:else if isKoth}
		<KothForm
			items={data.items}
			shuffled={data.template.bracket_order !== "ordered"}
			koth={draftKoth}
			ranks={data.kothRanks}
			exportInfo={{
				author: data.username ?? "",
				templateTitle: data.template.title,
				link: `${page.url.host}/templates/${data.template.id}`
			}}
			bind:started={kothStarted}
			bind:title
			bind:visibility
			bind:share
			id="rank-form"
			metaOutside
			draftKey={data.template.id}
			guest={!data.user}
			submitLabel="Lock it in"
			{readyNote}
			{autoSubmit}
		/>
	{:else}
		<ListForm
			items={data.items}
			tiers={draft?.tiers ?? data.template.default_tiers}
			placements={draft?.placements ?? {}}
			templateTiers={data.template.default_tiers}
			unrankableLabel={data.template.unrankable_label}
			baseTiers={draft ? (draft.templateTiers ?? draft.tiers) : null}
			bind:title
			bind:visibility
			bind:share
			id="rank-form"
			metaOutside
			draftKey={data.template.id}
			guest={!data.user}
			submitLabel="Lock it in"
			{readyNote}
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
</style>
