<script lang="ts">
	import { enhance } from "$app/forms";
	import { page } from "$app/state";
	import Avatar from "$lib/components/Avatar.svelte";
	import ExportImage from "$lib/components/ExportImage.svelte";
	import HotTakes from "$lib/components/HotTakes.svelte";
	import SocialMeta from "$lib/components/SocialMeta.svelte";
	import TierListView from "$lib/components/TierListView.svelte";
	import BracketView from "$lib/components/BracketView.svelte";
	import BlindView from "$lib/components/BlindView.svelte";
	import ConfirmDialog from "$lib/components/ConfirmDialog.svelte";
	import { formatNoun } from "$lib/formats";
	import { champion } from "$lib/bracket";
	import { visibilityChip } from "$lib/visibility";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const isOwner = $derived(data.user?.id === data.list.owner_id);
	const justSaved = $derived(page.url.searchParams.has("saved"));
	const chip = $derived(visibilityChip(data.list.visibility));
	const author = $derived(data.list.profiles?.username ?? "Someone");
	const isBracket = $derived(
		data.template.format === "bracket" && !!data.template.bracket_seed
	);
	const isBlind = $derived(data.template.format === "blind");
	const listNoun = $derived(formatNoun(data.template.format));
	let deleteForm = $state<HTMLFormElement>();
	let deleteDialog = $state<ReturnType<typeof ConfirmDialog>>();
	let deleteConfirmed = false;
	const noun = $derived(
		isBracket ? "bracket" : isBlind ? "blind ranking" : "ranking"
	);
	const blindSlots = $derived(isBlind ? (data.list.picks ?? []) : []);
	const shareButton = "Share";
	const championLabel = $derived(
		isBracket && data.list.picks
			? data.items.find((i) => i.id === champion(data.list.picks!))?.label
			: null
	);
	const rankedCount = $derived(
		new Set(Object.values(data.list.placements).flat()).size
	);
	const exportOptions = $derived({
		title: data.list.title,
		author,
		templateTitle: data.template.title,
		tiers: data.list.tiers,
		placements: data.list.placements,
		items: data.items,
		link: `${page.url.host}/lists/${data.list.id}`,
		bracket:
			isBracket && data.template.bracket_seed
				? { seed: data.template.bracket_seed, picks: data.list.picks ?? [] }
				: undefined,
		blind: isBlind ? { slots: blindSlots } : undefined,
		hotTakes: data.hotTakes?.length
			? {
					heading: `${author}’s hottest takes`,
					who: author,
					rows: data.hotTakes.flatMap((take) => {
						const item = data.items.find((i) => i.id === take.itemId);
						return item
							? [
									{
										item,
										mine: take.mine,
										others: take.others,
										higher: take.diff > 0
									}
								]
							: [];
					})
				}
			: undefined
	});
</script>

<SocialMeta
	title={data.list.title}
	noindex={data.list.visibility !== "public" ||
		data.template.visibility !== "public"}
	description={isBracket
		? `${author}’s champion of “${data.template.title}”: ${championLabel ?? "?"}. Do you agree? Fill out your own bracket and compare.`
		: isBlind
			? `${author}’s blind top ${blindSlots.length} of “${data.template.title}”, with #1: ${data.items.find((i) => i.id === blindSlots[0])?.label ?? "?"}. Could you do better without knowing what’s next?`
			: `${author} ranked ${rankedCount} ${rankedCount === 1 ? "item" : "items"} from “${data.template.title}”. Do you agree? Make your own ranking and compare.`}
/>

{#if justSaved}
	<p class="form-success">
		{#if data.list.visibility === "public"}
			Saved! Use “{shareButton}” to send it to others. Your {noun} also shows on the
			template page.
		{:else if data.list.visibility === "unlisted"}
			Saved! Only people you send the link to can see this {noun}. Use “{shareButton}”
			to send it to them.
		{:else}
			Saved as private. Only you can see it. Edit it to share it.
		{/if}
	</p>
{/if}

<div class="head">
	<div>
		<p class="muted crumbs">
			<a href="/templates/{data.template.id}">{data.template.title}</a> · by
			<span class="byline"
				><Avatar
					name={data.list.profiles?.username}
					path={data.list.profiles?.avatar_path}
					size={22}
				/>{data.list.profiles?.username ?? "someone"}</span
			>
			{#if chip}<span class="chip">{chip}</span>{/if}
		</p>
		<h1>{data.list.title}</h1>
	</div>
	<div class="row">
		<ExportImage
			options={exportOptions}
			optional={!isBracket && !isBlind && data.hotTakes?.length
				? { key: "hotTakes", label: "Include hot takes" }
				: null}
			shareUrl={data.list.visibility === "private"
				? null
				: `${page.url.origin}/lists/${data.list.id}`}
			noLinkHint={isOwner
				? "This list is private. Edit it to share a link."
				: ""}
		/>
		{#if isOwner}
			<a class="btn btn-secondary btn-small" href="/lists/{data.list.id}/edit"
				>Edit</a
			>
			<form
				bind:this={deleteForm}
				method="POST"
				action="?/delete"
				use:enhance={({ cancel }) => {
					if (!deleteConfirmed) {
						cancel();
						deleteDialog?.open();
					}
					deleteConfirmed = false;
				}}
			>
				<button class="btn btn-danger btn-small" type="submit">Delete</button>
			</form>
			<ConfirmDialog
				bind:this={deleteDialog}
				title="Delete this {listNoun}?"
				message="This can’t be undone."
				confirmLabel="Delete"
				cancelLabel="Keep it"
				danger
				onconfirm={() => {
					deleteConfirmed = true;
					deleteForm?.requestSubmit();
				}}
			/>
		{/if}
	</div>
</div>

{#if isBracket && data.template.bracket_seed}
	<BracketView
		seed={data.template.bracket_seed}
		picks={data.list.picks ?? []}
		items={data.items}
	/>
{:else if isBlind}
	<BlindView slots={blindSlots} items={data.items} />
{:else}
	<p class="muted tip">Click an item to see its picture in full size.</p>
	<TierListView
		tiers={data.list.tiers}
		placements={data.list.placements}
		items={data.items}
		showUnranked
		itemHref={(itemId) => `/lists/${data.list.id}/items/${itemId}`}
	/>
{/if}

{#if !isBracket && !isBlind}
	<HotTakes
		status={data.hotTakesState}
		takes={data.hotTakes}
		items={data.items}
		whose={data.list.profiles?.username ?? "this person"}
		isOwner={data.isOwner}
		rankHref="/templates/{data.template.id}/rank"
	/>
{/if}

<div class="cta card">
	<div>
		<h2>Disagree?</h2>
		<p class="muted">
			{isBracket
				? "Fill out your own bracket of"
				: isBlind
					? "Try your own blind ranking of"
					: "Make your own ranking of"}
			{data.template.title} and compare.
		</p>
	</div>
	<div class="row">
		<a class="btn" href="/templates/{data.template.id}/rank"
			>{isBracket
				? "Fill out my bracket"
				: isBlind
					? "Try it blind"
					: "Make my ranking"}</a
		>
		<a class="btn btn-secondary" href="/templates/{data.template.id}"
			>{isBracket
				? "See all brackets"
				: isBlind
					? "See all blind rankings"
					: "See all rankings"}</a
		>
	</div>
</div>

<style>
	.byline {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		vertical-align: middle;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 16px;
		flex-wrap: wrap;
		margin: 16px 0;
	}
	.head form {
		margin: 0;
	}
	.crumbs {
		margin: 0 0 6px;
	}
	.tip {
		margin: 0 0 8px;
		font-size: 0.875rem;
	}
	.cta {
		margin-top: 32px;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
		flex-wrap: wrap;
	}
	.cta h2,
	.cta p {
		margin: 0;
	}
</style>
