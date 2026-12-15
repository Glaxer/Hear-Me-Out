<script lang="ts">
	import ReportButton from "$lib/components/ReportButton.svelte";
	import HiddenNotice from "$lib/components/HiddenNotice.svelte";
	import Star from "@lucide/svelte/icons/star";
	import Eye from "@lucide/svelte/icons/eye";
	import Copy from "@lucide/svelte/icons/copy";
	import Pencil from "@lucide/svelte/icons/pencil";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import { imageUrl } from "$lib/images";
	import { tooltip } from "$lib/tooltip";
	import { enhance } from "$app/forms";
	import { page } from "$app/state";
	import Avatar from "$lib/components/Avatar.svelte";
	import ConfirmDialog from "$lib/components/ConfirmDialog.svelte";
	import ReplayDialog from "$lib/components/ReplayDialog.svelte";
	import ItemTile from "$lib/components/ItemTile.svelte";
	import ShareLink from "$lib/components/ShareLink.svelte";
	import SocialMeta from "$lib/components/SocialMeta.svelte";
	import VerdictSection from "$lib/components/VerdictSection.svelte";
	import ChampionTally from "$lib/components/ChampionTally.svelte";
	import BlindVerdict from "$lib/components/BlindVerdict.svelte";
	import KothVerdict from "$lib/components/KothVerdict.svelte";
	import { slotCount } from "$lib/blind";
	import { formatChip, formatNoun } from "$lib/formats";
	import RankingPreview from "$lib/components/RankingPreview.svelte";
	import BracketView from "$lib/components/BracketView.svelte";
	import RoundPanel from "$lib/components/RoundPanel.svelte";
	import { byeCount, emptyPicks, matches } from "$lib/bracket";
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
	let replayDialog = $state<ReturnType<typeof ReplayDialog>>();
	const others = $derived(
		data.lists.filter(
			(l) => l.owner_id !== data.user?.id && l.visibility === "public"
		)
	);
	const LISTS_SHOWN = 12;
	let allOthers = $state(false);
	const shownOthers = $derived(
		allOthers ? others : others.slice(0, LISTS_SHOWN)
	);
	const unlisted = $derived(data.template.visibility === "unlisted");
	const isBracket = $derived(data.template.format === "bracket");
	const isBlind = $derived(data.template.format === "blind");
	const isKoth = $derived(data.template.format === "koth");
	let deleteForm = $state<HTMLFormElement>();
	let deleteDialog = $state<ReturnType<typeof ConfirmDialog>>();
	let deleteConfirmed = false;
	const noun = $derived(
		isBracket
			? "bracket"
			: isBlind
				? "blind ranking"
				: isKoth
					? "king of the hill"
					: "ranking"
	);
	let showItems = $state(false);
	// Brackets: the empty first round, so visitors see the items and how the format works.
	// Open from the start, unless it's big (it's tall and wide).
	const seed = $derived(data.template.bracket_seed);
	const byes = $derived(byeCount(data.items.length));
	// Writable: the button overrides it; it resets when going to another template
	let showBracket = $derived(data.items.length <= 16);
	let previewRound = $state(0);
	// The cover: the first four items, like the template cards
	const coverItems = $derived(data.items.slice(0, 4));
</script>

<SocialMeta
	title={data.template.title}
	noindex={unlisted}
	description={data.template.description ||
		(isBracket
			? `A ${data.items.length}-item tournament bracket. Pick the winners, then see who everyone else crowned.`
			: isBlind
				? `A blind top ${slotCount(data.items.length)}: the items show up one at a time and you place each without knowing what’s next.`
				: isKoth
					? `King of the hill with ${data.items.length} items: every item challenges the king, and the one you like stays on. Crown yours, then see everyone else’s.`
					: `Rank ${data.items.length} items, then see how your picks compare with everyone else’s.`)}
/>

<div class="band band-top cover-band">
	<div class="head">
		<div class="cover" aria-hidden="true">
			{#each coverItems as item, i (i)}
				{@const src = imageUrl(item.image_path)}
				<div class="cover-cell">
					{#if src}<img {src} alt="" />{:else}<span>{item.label}</span>{/if}
				</div>
			{/each}
		</div>
		<div class="head-text">
			<p class="kicker">
				<span>{formatChip(data.template.format) ?? "Tier list"} template</span>
				<span class="chip">{data.template.category}</span>
				{#if unlisted}<span class="chip">Link only</span>{/if}
			</p>
			<h1>{data.template.title}</h1>
			<p class="meta">
				{#if data.template.description}{data.template.description} ·{" "}{/if}by
				<Avatar
					name={data.template.profiles?.username}
					path={data.template.profiles?.avatar_path}
					size={20}
				/>
				{data.template.profiles?.username ?? "someone"} · {data.items.length} items
				· {data.rankingCount}
				{isBracket
					? data.rankingCount === 1
						? "bracket"
						: "brackets"
					: isKoth
						? data.rankingCount === 1
							? "run"
							: "runs"
						: data.rankingCount === 1
							? "ranking"
							: "rankings"}
			</p>
			<div class="actions">
				{#if data.own && (isBlind || isKoth)}
					<button
						class="btn rank"
						type="button"
						onclick={() => replayDialog?.open()}
						>{isKoth ? "Play again" : "Try it again"}</button
					>
				{:else if data.own}
					<a class="btn rank" href="/lists/{data.own.id}/edit"
						><Pencil size={16} aria-hidden="true" />{isBracket
							? "Edit my bracket"
							: "Edit my ranking"}</a
					>
				{:else}
					<a class="btn rank" href="/templates/{data.template.id}/rank">
						{#if isBracket}
							Fill out the bracket
						{:else if isBlind}
							Start blind ranking
						{:else if isKoth}
							Play king of the hill
						{:else}
							Rank this
						{/if}
					</a>
				{/if}
				<span
					class="share"
					title="Anyone with this link can make their own {noun}{unlisted
						? '. This template is hidden from browse and search, so the link is the only way in.'
						: '.'}"
				>
					<ShareLink
						variant="large"
						url="{page.url.origin}/templates/{data.template.id}"
					/>
				</span>
				<div class="icon-actions">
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
										showError(
											"Couldn’t update your favorites. Please try again."
										);
									}
								};
							}}
						>
							<button
								class="round"
								class:on={isFavorite}
								type="submit"
								aria-pressed={isFavorite}
								aria-label={isFavorite
									? "Remove from favorites"
									: "Add to favorites"}
								use:tooltip={isFavorite ? "Favorited" : "Favorite"}
								disabled={savingFavorite}
							>
								<Star
									size={19}
									fill={isFavorite ? "currentColor" : "none"}
									aria-hidden="true"
								/>
							</button>
						</form>
					{:else}
						<a
							class="round"
							href="/login?redirectTo=/templates/{data.template
								.id}&reason=favorite"
							aria-label="Log in to add to favorites"
							use:tooltip={"Favorite"}><Star size={19} aria-hidden="true" /></a
						>
					{/if}
					<a
						class="round"
						href="/templates/new?from={data.template.id}"
						aria-label="Duplicate: make your own template from a copy of this one"
						use:tooltip={"Duplicate"}><Copy size={19} aria-hidden="true" /></a
					>
					{#if !isOwner}
						<ReportButton
							kind="template"
							id={data.template.id}
							title={data.template.title}
							loggedIn={!!data.user}
						/>
					{/if}
					{#if isOwner}
						<a
							class="round"
							href="/templates/{data.template.id}/edit"
							aria-label="Edit template"
							use:tooltip={"Edit"}><Pencil size={19} aria-hidden="true" /></a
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
							<button
								class="round danger"
								type="submit"
								aria-label="Delete template"
								use:tooltip={"Delete"}
								><Trash2 size={19} aria-hidden="true" /></button
							>
						</form>
						<ConfirmDialog
							bind:this={deleteDialog}
							title="Delete this template?"
							message="“{data.template
								.title}” is deleted for good, with every {formatNoun(
								data.template.format
							)} made from it."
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
	</div>
</div>

{#if data.template.hidden_at && isOwner}
	<HiddenNotice noun="template" />
{/if}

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
		templateTitle={data.template.title}
		loggedIn={!!data.user}
		everyone={data.bracketVerdict?.everyone ?? null}
		closest={data.bracketVerdict?.closest ?? []}
		yourPick={data.bracketVerdict?.yourPick ?? null}
	/>
{:else if isBlind}
	<BlindVerdict
		status={data.verdictState}
		rows={data.blind?.rows ?? []}
		yourSlots={data.blind?.yourSlots ?? null}
		templateTitle={data.template.title}
		total={data.rankingCount}
		minRankings={data.minRankings}
		slots={slotCount(data.items.length)}
		items={data.items}
		templateId={data.template.id}
		loggedIn={!!data.user}
	/>
{:else if isKoth}
	<KothVerdict
		status={data.verdictState}
		rows={data.koth?.rows ?? []}
		headToHead={data.koth?.headToHead ?? []}
		yourKing={data.koth?.yourKing ?? null}
		total={data.rankingCount}
		minRankings={data.minRankings}
		items={data.items}
		templateId={data.template.id}
		templateTitle={data.template.title}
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
		unrankableLabel={data.template.unrankable_label}
	/>
{/if}

<!-- Once the verdict shows, "Everyone's bracket" already shows the bracket -->
{#if isBracket && seed && !data.bracketVerdict}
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
			<div class="preview-wide">
				<BracketView {seed} picks={emptyPicks(seed)} items={data.items} />
			</div>
			<!-- Phones: one round at a time instead of a bracket that scrolls sideways -->
			<div class="card preview-rounds">
				<RoundPanel
					all={matches(seed, emptyPicks(seed))}
					items={data.items}
					bind:round={previewRound}
				/>
			</div>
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
{:else if isKoth}
	<section class="bracket-preview" aria-labelledby="koth-how-title">
		<h2 id="koth-how-title">How it works</h2>
		<p class="muted preview-note">
			The {data.items.length} items come in one at a time{data.template
				.bracket_order === "ordered"
				? ""
				: ", in a random order"}. The first one is king, and every next one
			challenges it: keep your king or crown the challenger. Whoever is king
			after
			{data.items.length - 1} matches wins.
		</p>
		<button
			class="link-button muted"
			type="button"
			aria-expanded={showItems}
			onclick={() => (showItems = !showItems)}
		>
			{showItems ? "Hide" : "Show"} the {data.items.length} items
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
					? "Your bracket"
					: isBlind
						? "Your blind ranking"
						: isKoth
							? "Your run"
							: "Your ranking"}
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
						koth={isKoth}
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
					: isKoth
						? "Everyone’s runs"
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
							: isKoth
								? "played your own run"
								: "made your own ranking"}</a
				>, so they can’t sway your picks. You can still open one to peek.
			</p>
		{/if}
		<div class="list-grid">
			{#each shownOthers as list (list.id)}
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
							koth={isKoth}
						/>
						{#if !data.revealed}
							<span class="peek">Click to peek</span>
						{/if}
					</div>
				</a>
			{/each}
		</div>
		{#if others.length > LISTS_SHOWN}
			<button
				type="button"
				class="btn btn-secondary show-more"
				aria-expanded={allOthers}
				onclick={() => (allOthers = !allOthers)}
				>{allOthers ? "Show fewer" : `Show all ${others.length}`}</button
			>
		{/if}
	{:else}
		<p class="empty">
			No one else has {isBracket || isBlind || isKoth
				? "done this"
				: "ranked this"} yet. Share the link to this page to get opinions!
		</p>
	{/if}
</section>

{#if data.own && (isBlind || isKoth)}
	<ReplayDialog
		bind:this={replayDialog}
		own={data.own}
		templateId={data.template.id}
		koth={isKoth}
	/>
{/if}

<style>
	.show-more {
		display: flex;
		margin: 16px auto 0;
	}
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
	.cover-band {
		margin-bottom: 32px;
	}
	.head {
		display: flex;
		align-items: flex-end;
		gap: 28px;
		padding: 32px 0;
	}
	.cover {
		flex: none;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 3px;
		width: 160px;
		height: 160px;
		border-radius: 12px;
		overflow: hidden;
	}
	.cover-cell {
		position: relative;
		display: grid;
		place-items: center;
		padding: 4px;
		background: var(--badge);
		font-size: 0.75rem;
		font-weight: 600;
		text-align: center;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.cover-cell img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.head-text {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 10px;
	}
	.kicker {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
		margin: 0;
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.head h1 {
		margin: 0;
		font-size: clamp(2rem, 5vw, 3.75rem);
		line-height: 1;
		overflow-wrap: anywhere;
	}
	.meta {
		margin: 0;
		color: var(--ink-soft);
		font-size: 0.9375rem;
	}
	.meta :global(.avatar) {
		display: inline-grid;
		vertical-align: middle;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		margin-top: 6px;
	}
	.actions form {
		margin: 0;
	}
	.icon-actions {
		display: flex;
		gap: 8px;
	}
	.round {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		padding: 0;
		border: none;
		border-radius: 50%;
		background: var(--surface-2);
		color: #c9c9cf;
		cursor: pointer;
		text-decoration: none;
		transition:
			background-color 0.12s ease,
			color 0.12s ease;
	}
	.round:hover {
		background: var(--surface-3);
		color: var(--ink);
	}
	.round.on {
		color: var(--star);
	}
	.round.danger {
		color: var(--danger);
	}
	.show-items {
		margin-top: 20px;
	}
	.preview-rounds {
		display: none;
		padding: 16px;
	}
	@media (max-width: 900px) {
		.preview-wide {
			display: none;
		}
		.preview-rounds {
			display: block;
		}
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
	/* A border on hover shows the whole card opens the ranking */
	.list-card {
		display: grid;
		gap: 10px;
		text-decoration: none;
		align-content: start;
		border: 2px solid transparent;
		transition:
			border-color 0.12s ease,
			background-color 0.12s ease;
	}
	.list-card:hover,
	.list-card:focus-visible {
		border-color: var(--accent);
		background: var(--surface-2);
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
		.cover-band {
			margin-bottom: 24px;
		}
		.head {
			flex-direction: column;
			align-items: stretch;
			gap: 12px;
			padding: 20px 0 22px;
		}
		/* Phones: the cover becomes a strip, like the template cards */
		.cover {
			grid-template-columns: repeat(4, minmax(0, 1fr));
			width: auto;
			height: 84px;
			border-radius: var(--radius-small);
		}
		.head h1 {
			font-size: 2rem;
		}
		.actions {
			display: grid;
			grid-template-columns: 3fr 2fr;
			gap: 8px;
		}
		.actions .rank,
		.share :global(.btn) {
			width: 100%;
			min-height: 48px;
		}
		.icon-actions {
			grid-column: 1 / -1;
		}
	}
</style>
