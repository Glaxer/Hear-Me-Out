<script lang="ts">
	import Star from "@lucide/svelte/icons/star";
	import Eye from "@lucide/svelte/icons/eye";
	import { enhance } from "$app/forms";
	import { page } from "$app/state";
	import Avatar from "$lib/components/Avatar.svelte";
	import ConfirmDialog from "$lib/components/ConfirmDialog.svelte";
	import ItemTile from "$lib/components/ItemTile.svelte";
	import ShareLink from "$lib/components/ShareLink.svelte";
	import SocialMeta from "$lib/components/SocialMeta.svelte";
	import VerdictSection from "$lib/components/VerdictSection.svelte";
	import ChampionTally from "$lib/components/ChampionTally.svelte";
	import BlindVerdict from "$lib/components/BlindVerdict.svelte";
	import { slotCount } from "$lib/blind";
	import { formatChip, formatNoun } from "$lib/formats";
	import RankingPreview from "$lib/components/RankingPreview.svelte";
	import BracketView from "$lib/components/BracketView.svelte";
	import { byeCount, emptyPicks } from "$lib/bracket";
	import { visibilityChip } from "$lib/visibility";
	import { toast } from "$lib/toast.svelte";
	import { showError } from "$lib/formErrors.svelte";

	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	// Writable: flips straight away when pressed, and resets when going to another template
	let isFavorite = $derived(data.isFavorite);
	let savingFavorite = $state(false);

	const isOwner = $derived(data.user?.id === data.template.owner_id);
	const mine = $derived(data.lists.filter((l) => l.owner_id === data.user?.id));
	const others = $derived(
		data.lists.filter(
			(l) => l.owner_id !== data.user?.id && l.visibility === "public"
		)
	);
	const unlisted = $derived(data.template.visibility === "unlisted");
	const isBracket = $derived(data.template.format === "bracket");
	const isBlind = $derived(data.template.format === "blind");
	let deleteForm = $state<HTMLFormElement>();
	let deleteDialog = $state<ReturnType<typeof ConfirmDialog>>();
	let deleteConfirmed = false;
	const noun = $derived(
		isBracket ? "bracket" : isBlind ? "blind ranking" : "ranking"
	);
	let showItems = $state(false);
	// Brackets: the empty first round, so visitors see the items and how the format works.
	// Open from the start, unless it's big (it's tall and wide).
	const seed = $derived(data.template.bracket_seed);
	const byes = $derived(byeCount(data.items.length));
	// Writable: the button overrides it; it resets when going to another template
	let showBracket = $derived(data.items.length <= 16);
</script>

<SocialMeta
	title={data.template.title}
	noindex={unlisted}
	description={data.template.description ||
		(isBracket
			? `A ${data.items.length}-item tournament bracket. Pick the winners, then see who everyone else crowned.`
			: isBlind
				? `A blind top ${slotCount(data.items.length)}: the items show up one at a time and you place each without knowing what’s next.`
				: `Rank ${data.items.length} items, then see how your picks compare with everyone else’s.`)}
/>

<div class="head">
	<div>
		<p class="row crumbs">
			<span class="chip">{data.template.category}</span>
			{#if formatChip(data.template.format)}<span class="chip"
					>{formatChip(data.template.format)}</span
				>{/if}
			{#if unlisted}<span class="chip">Link only</span>{/if}
			<span class="muted byline"
				>by <Avatar
					name={data.template.profiles?.username}
					path={data.template.profiles?.avatar_path}
					size={22}
				/>
				{data.template.profiles?.username ?? "someone"}</span
			>
		</p>
		<h1>{data.template.title}</h1>
		{#if data.template.description}<p class="desc">
				{data.template.description}
			</p>{/if}
	</div>
	<div class="actions">
		<div class="main-actions">
			<span
				title="Anyone with this link can make their own {noun}{unlisted
					? '. This template is hidden from browse and search, so the link is the only way in.'
					: '.'}"
			>
				<ShareLink
					variant="large"
					url="{page.url.origin}/templates/{data.template.id}"
				/>
			</span>
			<a class="btn" href="/templates/{data.template.id}/rank">
				{#if isBracket}
					{mine.length ? "Fill it out again" : "Fill out the bracket"}
				{:else if isBlind}
					{mine.length ? "Try it again" : "Start blind ranking"}
				{:else}
					{mine.length ? "Make another ranking" : "Rank this"}
				{/if}
			</a>
		</div>
		<div class="more-actions">
			{#if data.user}
				<form
					method="POST"
					action="?/favorite"
					use:enhance={() => {
						const was = isFavorite;
						isFavorite = !was;
						savingFavorite = true;
						return async ({ result }) => {
							savingFavorite = false;
							if (result.type === "success") {
								toast(
									was
										? "It’s no longer in your favorites."
										: "Find it under Favorites on the templates page and on My page.",
									"success",
									5000,
									was ? "Removed from favorites" : "Added to favorites"
								);
							} else {
								isFavorite = was;
								showError("Couldn’t update your favorites. Please try again.");
							}
						};
					}}
				>
					<button
						class="btn btn-secondary btn-small favorite-button"
						class:on={isFavorite}
						type="submit"
						aria-pressed={isFavorite}
						disabled={savingFavorite}
					>
						<Star
							size={16}
							fill={isFavorite ? "currentColor" : "none"}
							aria-hidden="true"
						/>
						{isFavorite ? "Favorited" : "Favorite"}
					</button>
				</form>
			{:else}
				<a
					class="btn btn-secondary btn-small favorite-button"
					href="/login?redirectTo=/templates/{data.template.id}"
					title="Log in to keep your favorite templates"
					><Star size={16} aria-hidden="true" /> Favorite</a
				>
			{/if}
			<a
				class="btn btn-secondary btn-small"
				href="/templates/new?from={data.template.id}"
				title="Make your own template, starting from a copy of this one"
				>Duplicate</a
			>
			{#if isOwner}
				<a
					class="btn btn-secondary btn-small"
					href="/templates/{data.template.id}/edit">Edit template</a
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
					<button class="btn btn-danger btn-small" type="submit"
						>Delete template</button
					>
				</form>
				<ConfirmDialog
					bind:this={deleteDialog}
					title="Delete this template?"
					message="Every {formatNoun(
						data.template.format
					)} made from it is deleted too. This can’t be undone."
					confirmLabel="Delete template"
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
</div>

{#if data.peeking}
	<p class="peek-note" role="status">
		<span class="peek-text"
			><Eye size={18} aria-hidden="true" /> You’re peeking. Make your own {noun} to
			see where you agree.</span
		>
		<a href="/templates/{data.template.id}" data-sveltekit-noscroll
			>Hide it again</a
		>
	</p>
{/if}

{#if isBracket}
	<ChampionTally
		status={data.revealed ? "ready" : "locked"}
		tally={data.tally}
		total={data.rankingCount}
		items={data.items}
		templateId={data.template.id}
		loggedIn={!!data.user}
	/>
{:else if isBlind}
	<BlindVerdict
		status={data.verdictState}
		rows={data.blind?.rows ?? []}
		total={data.rankingCount}
		minRankings={data.minRankings}
		slots={slotCount(data.items.length)}
		items={data.items}
		templateId={data.template.id}
		loggedIn={!!data.user}
	/>
{:else}
	<VerdictSection
		status={data.verdictState}
		verdict={data.verdict}
		items={data.items}
		rankingCount={data.rankingCount}
		minRankings={data.minRankings}
		templateId={data.template.id}
		templateTitle={data.template.title}
		loggedIn={!!data.user}
		peeking={data.peeking}
	/>
{/if}

{#if isBracket && seed}
	<section class="bracket-preview" aria-labelledby="bracket-preview-title">
		<div class="preview-head">
			<h2 id="bracket-preview-title">The bracket</h2>
			<button
				class="link-button muted"
				type="button"
				aria-expanded={showBracket}
				onclick={() => (showBracket = !showBracket)}
			>
				{showBracket ? "Hide" : "Show"}
			</button>
		</div>
		<p class="muted preview-note">
			{data.items.length} items face off two at a time. Pick the winner of each match
			until one is left.{byes
				? ` ${byes} ${byes === 1 ? "item skips" : "items skip"} the first round.`
				: ""}
		</p>
		{#if showBracket}
			<BracketView {seed} picks={emptyPicks(seed)} items={data.items} />
		{/if}
	</section>
{:else if isBlind}
	<section class="bracket-preview" aria-labelledby="blind-how-title">
		<h2 id="blind-how-title">How it works</h2>
		<p class="muted preview-note">
			The {data.items.length} items show up one at a time{data.template
				.bracket_order === "ordered"
				? ""
				: ", in a random order"}. Put each one in a free spot of your top {slotCount(
				data.items.length
			)} without knowing what’s next. Once placed, it can’t move.
		</p>
		<button
			class="link-button muted"
			type="button"
			aria-expanded={showItems}
			onclick={() => (showItems = !showItems)}
		>
			{showItems ? "Hide" : "Show"} the {data.items.length} items (spoilers!)
		</button>
		{#if showItems}
			<div class="items">
				{#each data.items as item (item.id)}
					<div class="item-tile"><ItemTile {item} /></div>
				{/each}
			</div>
		{/if}
	</section>
{:else}
	<button
		class="link-button muted show-items"
		type="button"
		aria-expanded={showItems}
		onclick={() => (showItems = !showItems)}
	>
		{showItems ? "Hide" : "Show"} the {data.items.length} items in this template
	</button>
	{#if showItems}
		<div class="items">
			{#each data.items as item (item.id)}
				<div class="item-tile"><ItemTile {item} /></div>
			{/each}
		</div>
	{/if}
{/if}

{#if mine.length}
	<section class="section">
		<div class="section-head">
			<h2>
				{isBracket
					? "Your brackets"
					: isBlind
						? "Your blind rankings"
						: "Your rankings"}
			</h2>
		</div>
		<div class="list-grid">
			{#each mine as list (list.id)}
				<a class="card list-card" href="/lists/{list.id}">
					<div class="list-card-head">
						<strong>{list.title}</strong>
						{#if visibilityChip(list.visibility)}<span class="chip"
								>{visibilityChip(list.visibility)}</span
							>{/if}
					</div>
					<RankingPreview
						{list}
						items={data.items}
						bracket={isBracket}
						blind={isBlind}
					/>
				</a>
			{/each}
		</div>
	</section>
{/if}

<section class="section">
	<div class="section-head">
		<h2>
			{isBracket
				? "Everyone’s brackets"
				: isBlind
					? "Everyone’s blind rankings"
					: "Everyone’s rankings"}
			<span class="muted">({others.length})</span>
		</h2>
	</div>
	{#if others.length}
		{#if !data.revealed}
			<p class="muted blur-note">
				Blurred until you’ve <a href="/templates/{data.template.id}/rank"
					>{isBracket
						? "filled out your own bracket"
						: isBlind
							? "done your own blind ranking"
							: "made your own ranking"}</a
				>, so they can’t sway your picks. You can still open one to peek.
			</p>
		{/if}
		<div class="list-grid">
			{#each others as list (list.id)}
				<a
					class="card list-card"
					class:hidden-ranking={!data.revealed}
					href="/lists/{list.id}"
				>
					<div class="list-card-head">
						<strong>{list.title}</strong>
						<span class="muted byline"
							><Avatar
								name={list.profiles?.username}
								path={list.profiles?.avatar_path}
								size={22}
							/>{list.profiles?.username ?? "someone"}</span
						>
					</div>
					<div class="preview" aria-hidden={!data.revealed}>
						<RankingPreview
							{list}
							items={data.items}
							bracket={isBracket}
							blind={isBlind}
						/>
						{#if !data.revealed}
							<span class="peek">Click to peek</span>
						{/if}
					</div>
				</a>
			{/each}
		</div>
	{:else}
		<p class="empty">
			No one else has {isBracket || isBlind ? "done this" : "ranked this"} yet. Share
			the link to this page to get opinions!
		</p>
	{/if}
</section>

<style>
	.peek-text {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.byline {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		vertical-align: middle;
	}
	.peek-note {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px 16px;
		flex-wrap: wrap;
		margin: 24px 0 0;
		padding: 10px 14px;
		border: 1px solid var(--line);
		border-radius: var(--radius-small);
		background: var(--surface);
		font-size: 0.9375rem;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 24px;
		flex-wrap: wrap;
		margin-bottom: 12px;
	}
	.crumbs {
		margin: 0 0 8px;
		font-size: 0.875rem;
	}
	.desc {
		max-width: 60ch;
		margin: 0;
	}
	.actions {
		display: grid;
		gap: 8px;
		justify-items: end;
	}
	.actions form {
		margin: 0;
	}
	.main-actions,
	.more-actions form {
		margin: 0;
	}
	.favorite-button.on {
		border-color: #f5c84c;
	}
	.favorite-button.on :global(svg) {
		color: #f5c84c;
	}
	.more-actions {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		justify-content: flex-end;
	}
	.show-items {
		margin-top: 20px;
	}
	.bracket-preview {
		margin-top: 28px;
	}
	.preview-head {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.preview-head h2 {
		margin: 0;
	}
	.preview-note {
		margin: 4px 0 12px;
		font-size: 0.9375rem;
	}
	.items {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin-top: 12px;
	}
	.list-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
		gap: 16px;
	}
	.list-card {
		display: grid;
		gap: 10px;
		text-decoration: none;
		align-content: start;
		transition: border-color 0.12s ease;
	}
	.list-card:hover {
		border-color: var(--ink-soft);
	}
	.blur-note {
		margin: 0 0 12px;
		font-size: 0.875rem;
	}
	.preview {
		position: relative;
	}
	/* Not ranked yet: hide where things landed, but keep the card clickable */
	.hidden-ranking .preview :global(*) {
		pointer-events: none; /* no tooltips revealing item names */
	}
	.hidden-ranking .preview > :global(:first-child) {
		filter: blur(7px);
		opacity: 0.8;
		user-select: none;
	}
	.peek {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
		opacity: 0;
		transition: opacity 0.12s ease;
	}
	.hidden-ranking:hover .peek,
	.hidden-ranking:focus-visible .peek {
		opacity: 1;
	}
	/* Touch screens can't hover, so always show the hint there */
	@media (hover: none) {
		.peek {
			opacity: 1;
		}
	}
	.list-card-head {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		align-items: center;
	}
	@media (max-width: 640px) {
		/* Phones: buttons side by side, wrapping as needed, instead of a ragged column */
		.actions {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			width: 100%;
		}
	}
</style>
