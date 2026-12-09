<script lang="ts">
	import Avatar from "$lib/components/Avatar.svelte";
	import SocialMeta from "$lib/components/SocialMeta.svelte";
	import TemplateCard from "$lib/components/TemplateCard.svelte";
	import ArrowRight from "@lucide/svelte/icons/arrow-right";
	import Crown from "@lucide/svelte/icons/crown";
	import Search from "@lucide/svelte/icons/search";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();
</script>

<SocialMeta
	siteFirst
	title="Make, share and compare tier lists"
	description="Rank anything as a tier list, bracket, blind ranking or king of the hill, share the link, and see how everyone else ranked it."
/>

{#snippet tierArt()}
	<span class="tier-art" aria-hidden="true">
		{#each [["var(--tier-s)", 3], ["var(--tier-a)", 2], ["var(--tier-b)", 1]] as const as [color, n], r (r)}
			<span class="art-row">
				<span style:background={color}></span>
				{#each Array(n) as _, i (i)}<span></span>{/each}
			</span>
		{/each}
	</span>
{/snippet}

{#snippet bracketArt()}
	<svg
		class="bracket-art"
		viewBox="0 0 150 80"
		fill="none"
		stroke-width="3"
		aria-hidden="true"
		><path
			d="M6 8h30v22H6M6 50h30v22H6M36 19h22v42H36M58 40h30"
			stroke="var(--badge)"
		/><path d="M88 40h18" stroke="var(--accent)" /><path
			d="M116 28h18v8a9 9 0 0 1-18 0zM125 45v8M119 55h12"
			stroke="var(--accent)"
			stroke-linejoin="round"
			stroke-linecap="round"
		/></svg
	>
{/snippet}

{#snippet blindArt()}
	<span class="blind-art" aria-hidden="true">
		<span class="blind-card">?</span>
		<span class="blind-slots">
			{#each [1, 2, 3] as n (n)}<span>{n}</span>{/each}
		</span>
	</span>
{/snippet}

{#snippet kothArt()}
	<span class="koth-art" aria-hidden="true">
		<span class="koth-king"
			><Crown size={18} strokeWidth={2.5} /><span class="koth-tile"
			></span></span
		>
		<span class="koth-vs">vs</span>
		<span class="koth-deck"><span></span><span></span></span>
	</span>
{/snippet}

<section class="start">
	<div>
		<h1>What do you want to rank?</h1>
		<p class="lead">Pick a format and start right away. No account needed.</p>
	</div>

	<div class="formats">
		<a class="format tier" href="/quick">
			<span class="art">{@render tierArt()}</span>
			<span class="format-foot">
				<span>
					<strong>Tier list</strong>
					<span class="muted">Sort items into tiers, from S down.</span>
				</span>
				<span class="go primary"
					><ArrowRight size={20} strokeWidth={2.5} /></span
				>
			</span>
		</a>
		<a class="format" href="/quick?format=bracket">
			<span class="art">{@render bracketArt()}</span>
			<span class="format-foot">
				<span>
					<strong>Bracket</strong>
					<span class="muted long"
						>Pick winners match by match until one is left.</span
					>
					<span class="muted short">Winners, match by match.</span>
				</span>
				<span class="go"><ArrowRight size={18} strokeWidth={2.5} /></span>
			</span>
		</a>
		<a class="format" href="/quick?format=blind">
			<span class="art">{@render blindArt()}</span>
			<span class="format-foot">
				<span>
					<strong>Blind ranking</strong>
					<span class="muted long"
						>Items come one at a time. No peeking ahead.</span
					>
					<span class="muted short">One at a time, no peeking.</span>
				</span>
				<span class="go"><ArrowRight size={18} strokeWidth={2.5} /></span>
			</span>
		</a>
		<a class="format" href="/quick?format=koth">
			<span class="art">{@render kothArt()}</span>
			<span class="format-foot">
				<span>
					<strong>King of the hill</strong>
					<span class="muted long"
						>The winner stays in for the next challenger.</span
					>
					<span class="muted short">The winner stays for the next one.</span>
				</span>
				<span class="go"><ArrowRight size={18} strokeWidth={2.5} /></span>
			</span>
		</a>
	</div>

	<div class="more">
		<a class="panel create" href="/templates/new">
			<span class="long">
				<strong>Want friends to rank the same thing?</strong>
				<span class="muted"
					>Make a template, share the link, compare everyone’s picks.</span
				>
			</span>
			<span class="short">
				<strong>Create a template</strong>
				<span class="muted">Share it and compare everyone’s picks.</span>
			</span>
			<span class="create-btn long">Create a template</span>
			<span class="go short"><ArrowRight size={18} strokeWidth={2.5} /></span>
		</a>
		<form class="panel search" action="/templates" method="GET" role="search">
			<label for="hero-search">Or find a template to rank</label>
			<span class="search-box">
				<Search size={20} aria-hidden="true" />
				<input
					id="hero-search"
					name="q"
					type="search"
					placeholder="Pizza toppings, games, movies…"
					autocomplete="off"
				/>
			</span>
		</form>
	</div>
</section>

<section class="section">
	<div class="section-head">
		<h2>Popular templates</h2>
		<a href="/templates">See all</a>
	</div>
	{#if data.popular.length}
		<div class="card-grid">
			{#each data.popular as template (template.id)}
				<TemplateCard
					{template}
					previewItems={template.template_items}
					favorite={data.favoriteIds.includes(template.id)}
					canFavorite={!!data.user}
				/>
			{/each}
		</div>
	{:else}
		<p class="empty">No templates yet. Be the first to make one!</p>
	{/if}
</section>

<section class="section">
	<div class="section-head"><h2>Freshly ranked</h2></div>
	{#if data.recentLists.length}
		<ul class="recent">
			{#each data.recentLists as list (list.id)}
				<li>
					<a href="/lists/{list.id}">
						<Avatar
							name={list.profiles?.username}
							path={list.profiles?.avatar_path}
							size={36}
						/>
						<span class="recent-text">
							<strong>{list.title}</strong>
							<span
								>{list.templates?.title} · by {list.profiles?.username ??
									"someone"}</span
							>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="empty">No tier lists yet.</p>
	{/if}
</section>

<style>
	.start {
		display: grid;
		gap: 28px;
		padding-top: 16px;
	}
	h1 {
		margin: 0 0 10px;
		font-size: clamp(2.25rem, 6vw, 3.5rem);
		line-height: 1.02;
		letter-spacing: -0.035em;
	}
	.lead {
		margin: 0;
		color: var(--ink-soft);
		font-size: 1.1875rem;
	}
	/* The tier list as the big card on the left, the other formats as rows beside it */
	.formats {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px 16px;
	}
	.format.tier {
		grid-row: 1 / span 3;
		grid-template-rows: minmax(0, 1fr) auto;
	}
	.format.tier .art {
		height: auto;
		min-height: 200px;
	}
	.format:not(.tier) {
		grid-template-columns: 150px minmax(0, 1fr);
		align-items: center;
		padding: 14px 16px 14px 14px;
	}
	.format:not(.tier) .art {
		height: 82px;
	}
	.format:not(.tier) strong {
		font-size: 1.125rem;
	}
	.format {
		display: grid;
		gap: 16px;
		padding: 18px;
		border-radius: 16px;
		background: var(--surface);
		text-decoration: none;
		transition: background-color 0.15s ease;
	}
	.format:hover {
		background: var(--surface-2);
	}
	.art {
		display: grid;
		place-items: center;
		height: 118px;
		border-radius: var(--radius-small);
		background: var(--bg);
	}
	.format-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
	}
	.format-foot > span:first-child {
		display: grid;
	}
	.format strong {
		font-size: 1.25rem;
	}
	.format .muted {
		font-size: 0.9375rem;
	}
	.go {
		flex: none;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--badge);
		color: var(--ink);
	}
	.go.primary {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.tier-art {
		display: grid;
		gap: 5px;
	}
	.art-row {
		display: flex;
		gap: 5px;
	}
	.art-row span {
		width: 28px;
		height: 28px;
		border-radius: 6px;
		background: var(--badge);
	}
	.bracket-art {
		width: 150px;
		height: 80px;
	}
	.blind-art {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.blind-card {
		display: grid;
		place-items: center;
		width: 62px;
		height: 82px;
		border-radius: 8px;
		background: var(--badge);
		color: var(--accent);
		font-family: var(--font-display);
		font-weight: 800;
		font-size: 2.125rem;
	}
	.blind-slots {
		display: grid;
		gap: 5px;
	}
	.blind-slots span {
		display: grid;
		place-items: center;
		width: 52px;
		height: 22px;
		border-radius: 5px;
		border: 2px dashed var(--badge);
		color: var(--ink-soft);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.koth-art {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.koth-king {
		display: grid;
		justify-items: center;
		gap: 2px;
		color: var(--accent);
	}
	.koth-tile {
		width: 42px;
		height: 42px;
		border-radius: 8px;
		background: var(--accent);
	}
	.koth-vs {
		margin-top: 18px;
		color: var(--ink-soft);
		font-size: 0.75rem;
		font-weight: 800;
	}
	.koth-deck {
		position: relative;
		width: 44px;
		height: 52px;
		margin-top: 14px;
	}
	.koth-deck span {
		position: absolute;
		inset: 0;
		border-radius: 8px;
		background: var(--badge);
	}
	.koth-deck span:first-child {
		translate: 6px -6px;
		opacity: 0.55;
	}
	.more {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 16px;
	}
	.panel {
		border-radius: 16px;
		background: var(--surface);
	}
	.create {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 18px 20px;
		text-decoration: none;
		transition: background-color 0.15s ease;
	}
	.create:hover {
		background: var(--surface-2);
	}
	.create > span:not(.go, .create-btn) {
		display: grid;
	}
	.short {
		display: none !important;
	}
	.create strong,
	.search label {
		font-weight: 700;
		font-size: 1.0625rem;
	}
	.create .muted {
		font-size: 0.9375rem;
	}
	.create-btn {
		flex: none;
		padding: 9px 18px;
		border-radius: 999px;
		border: 2px solid var(--surface-3);
		font-weight: 650;
		font-size: 0.9375rem;
		transition: border-color 0.15s ease;
	}
	.create:hover .create-btn {
		border-color: var(--accent);
	}
	.search {
		display: grid;
		gap: 8px;
		padding: 16px 20px;
		margin: 0;
	}
	.search-box {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 0 16px;
		border-radius: 999px;
		border: 2px solid var(--surface-3);
		background: var(--bg);
		color: var(--ink-soft);
		transition: border-color 0.12s ease;
	}
	.search-box:focus-within {
		border-color: var(--accent);
	}
	.search-box input {
		flex: 1;
		min-height: 46px;
		padding: 0;
		border: none;
		background: transparent;
		font-size: 1.0625rem;
	}
	.search-box input:focus {
		outline: none;
	}
	.section {
		margin-top: 56px;
	}
	.card-grid {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 12px 20px;
		margin: 0 -8px;
	}
	.recent {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 4px 14px;
	}
	.recent a {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px;
		border-radius: 8px;
		text-decoration: none;
		transition: background-color 0.12s ease;
	}
	.recent a:hover {
		background: var(--surface);
	}
	.recent-text {
		display: grid;
		min-width: 0;
	}
	.recent-text strong,
	.recent-text span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.recent-text span {
		color: var(--ink-soft);
		font-size: 0.875rem;
	}

	@media (max-width: 720px) {
		.start {
			gap: 16px;
			padding-top: 0;
		}
		.lead {
			font-size: 1rem;
			margin-top: -4px;
		}
		/* One format per row, the picture on the left */
		.formats {
			grid-template-columns: minmax(0, 1fr);
			gap: 10px;
		}
		.format {
			gap: 10px;
			padding: 14px;
			border-radius: var(--radius);
		}
		/* The tier list is the main way in: a full-width row with the art on the left */
		.format.tier,
		.format:not(.tier) {
			grid-row: auto;
			grid-template-rows: none;
			grid-template-columns: 76px minmax(0, 1fr);
			align-items: center;
			gap: 14px;
			padding: 14px;
		}
		.format.tier .art {
			width: 76px;
			height: 76px;
			min-height: 0;
		}
		.format.tier .art-row span {
			width: 14px;
			height: 14px;
			border-radius: 3px;
		}
		.format.tier .tier-art,
		.format.tier .art-row {
			gap: 4px;
		}
		.format:not(.tier) .art {
			width: 76px;
			height: 58px;
			overflow: hidden;
		}
		.format strong {
			font-size: 1.0625rem;
		}
		.format .muted {
			font-size: 0.875rem;
		}
		.format:not(.tier) .go {
			width: 32px;
			height: 32px;
		}
		.bracket-art {
			width: 64px;
			height: 34px;
		}
		.koth-art {
			gap: 5px;
		}
		.koth-king :global(svg) {
			width: 12px;
			height: 12px;
		}
		.koth-tile {
			width: 24px;
			height: 24px;
			border-radius: 5px;
		}
		.koth-vs {
			margin-top: 12px;
			font-size: 0.5625rem;
		}
		.koth-deck {
			width: 22px;
			height: 28px;
			margin-top: 10px;
		}
		.koth-deck span {
			border-radius: 5px;
		}
		.koth-deck span:first-child {
			translate: 3px -3px;
		}
		.blind-art {
			gap: 6px;
		}
		.blind-card {
			width: 26px;
			height: 36px;
			border-radius: 5px;
			font-size: 1rem;
		}
		.blind-slots {
			gap: 3px;
		}
		.blind-slots span {
			width: 24px;
			height: 10px;
			border-radius: 3px;
			font-size: 0;
		}
		.more {
			grid-template-columns: 1fr;
			gap: 10px;
		}
		.create {
			padding: 14px;
			border-radius: var(--radius);
		}
		.create strong {
			font-size: 1rem;
		}
		.create .muted {
			font-size: 0.875rem;
		}
		.search {
			padding: 0;
			background: none;
		}
		.search label {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.search-box {
			background: var(--surface);
			border-width: 1px;
			border-color: var(--line);
		}
		.search-box input {
			font-size: 1rem;
		}
		/* Phones get the short texts and a one-line "Create a template" row */
		.long {
			display: none !important;
		}
		.short {
			display: grid !important;
		}
		.create .go {
			width: 32px;
			height: 32px;
		}
		.section {
			margin-top: 36px;
		}
		/* One column of the four most popular, without the author */
		.card-grid {
			grid-template-columns: 1fr;
			gap: 16px;
		}
		.card-grid > :global(:nth-child(n + 5)),
		.card-grid :global(.author) {
			display: none;
		}
		.recent {
			grid-template-columns: 1fr;
		}
	}
</style>
