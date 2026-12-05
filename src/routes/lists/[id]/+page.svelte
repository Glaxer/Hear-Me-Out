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
	import ShareLink from "$lib/components/ShareLink.svelte";
	import { timeAgo } from "$lib/time";
	import { formatNoun } from "$lib/formats";
	import { champion } from "$lib/bracket";
	import { visibilityChip } from "$lib/visibility";
	import { imageUrl } from "$lib/images";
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
	const itemHref = (itemId: string) => `/lists/${data.list.id}/items/${itemId}`;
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

<header class="band band-top head-band">
	<div class="head">
		<div>
			<p class="muted crumbs">
				<span class="byline"
					><Avatar
						name={data.list.profiles?.username}
						path={data.list.profiles?.avatar_path}
						size={26}
					/><strong>{data.list.profiles?.username ?? "someone"}</strong></span
				>
				· ranked {timeAgo(data.list.updated_at)}
				{#if chip}<span class="chip">{chip}</span>{/if}
			</p>
			<h1>{data.list.title}</h1>
		</div>
		<div class="row">
			{#if data.list.visibility !== "private"}<ShareLink
					url="{page.url.origin}/lists/{data.list.id}"
					label="Share"
				/>{/if}
			<ExportImage
				label="Image"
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
</header>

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

<div class="layout" class:wide={isBracket || isBlind}>
	<div class="main">
		<p class="muted tip">Click an item to see its picture in full size.</p>
		{#if isBracket && data.template.bracket_seed}
			<BracketView
				seed={data.template.bracket_seed}
				picks={data.list.picks ?? []}
				items={data.items}
				{itemHref}
			/>
		{:else if isBlind}
			<BlindView slots={blindSlots} items={data.items} {itemHref} />
		{:else}
			<TierListView
				tiers={data.list.tiers}
				placements={data.list.placements}
				items={data.items}
				showUnranked
				{itemHref}
			/>
		{/if}
	</div>

	<aside class="side">
		<section class="from" aria-labelledby="from-title">
			<span class="from-label" id="from-title">Ranked from</span>
			<a class="from-link" href="/templates/{data.template.id}">
				<span class="strip" aria-hidden="true">
					{#each data.items.slice(0, 4) as item (item.id)}
						{@const src = imageUrl(item.image_path)}
						<span class="cell"
							>{#if src}<img
									{src}
									alt=""
									loading="lazy"
								/>{:else}{item.label}{/if}</span
						>
					{/each}
				</span>
				<strong>{data.template.title}</strong>
				<span class="muted small">{data.items.length} items</span>
			</a>
			<a class="btn" href="/templates/{data.template.id}/rank"
				>{isBracket
					? "Fill out my bracket"
					: isBlind
						? "Try it blind"
						: "Make my ranking"}</a
			>
			<a class="see-all" href="/templates/{data.template.id}"
				>{isBracket
					? "See all brackets"
					: isBlind
						? "See all blind rankings"
						: "See all rankings"}</a
			>
		</section>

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
	</aside>
</div>

<style>
	.byline {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		vertical-align: middle;
		color: var(--ink);
	}
	.head-band {
		margin-bottom: 24px;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px 16px;
		flex-wrap: wrap;
		padding-block: 18px 20px;
	}
	.head h1 {
		margin: 0;
		font-size: clamp(1.625rem, 4vw, 2.125rem);
	}
	.head form {
		margin: 0;
	}
	.crumbs {
		margin: 0 0 4px;
		font-size: 0.875rem;
	}
	.tip {
		margin: 0 0 8px;
		font-size: 0.875rem;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 24px;
		align-items: start;
	}
	/* Brackets and blind rankings need the full width; the side cards go underneath */
	.layout.wide {
		grid-template-columns: 1fr;
	}
	.layout.wide .side {
		grid-template-columns: minmax(0, 340px);
	}
	.main {
		min-width: 0;
	}
	.side {
		display: grid;
		gap: 16px;
	}
	.from {
		display: grid;
		gap: 12px;
		padding: 16px;
		border-radius: var(--radius);
		background: var(--surface);
	}
	.from-label {
		color: var(--ink-soft);
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.from-link {
		display: grid;
		gap: 2px;
		text-decoration: none;
	}
	.from-link strong {
		margin-top: 8px;
		font-size: 1.0625rem;
	}
	.strip {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 3px;
		height: 64px;
		border-radius: var(--radius-small);
		overflow: hidden;
	}
	.cell {
		position: relative;
		display: grid;
		place-items: center;
		padding: 2px;
		background: var(--badge);
		font-size: 0.625rem;
		font-weight: 600;
		text-align: center;
		overflow: hidden;
	}
	.cell img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.small {
		font-size: 0.875rem;
	}
	.see-all {
		justify-self: center;
		color: var(--ink-soft);
		font-size: 0.875rem;
	}
	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}
		/* Phones: hot takes first, the template card last */
		.side {
			display: flex;
			flex-direction: column-reverse;
		}
		.layout.wide .side {
			display: grid;
			grid-template-columns: 1fr;
		}
	}
</style>
