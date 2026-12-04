<script lang="ts">
	import Avatar from "$lib/components/Avatar.svelte";
	import SocialMeta from "$lib/components/SocialMeta.svelte";
	import TemplateCard from "$lib/components/TemplateCard.svelte";
	import { imageUrl } from "$lib/images";
	import Search from "@lucide/svelte/icons/search";
	import Trophy from "@lucide/svelte/icons/trophy";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	// Pictures from the popular templates fill the example board in the hero
	const pictures = $derived(
		data.popular
			.flatMap((t) => t.template_items)
			.map((i) => imageUrl(i.image_path))
			.filter((src): src is string => !!src)
	);
	const rows: [string, string, number][] = [
		["S", "var(--tier-s)", 4],
		["A", "var(--tier-a)", 5],
		["B", "var(--tier-b)", 3],
		["C", "var(--tier-c)", 2]
	];
	const boardRows = $derived.by(() => {
		let next = 0;
		return rows.map(([label, color, count]) => ({
			label,
			color,
			tiles: Array.from({ length: count }, () => pictures[next++] ?? null)
		}));
	});
</script>

<SocialMeta
	siteFirst
	title="Make, share and compare tier lists"
	description="Rank anything as a tier list, bracket or blind ranking, share the link, and see how everyone else ranked it."
/>

<section class="hero">
	<div class="hero-copy">
		<h1>Rank anything. See what everyone thinks.</h1>
		<p class="lead">
			Make a tier list in a minute, no account needed. Or pick a template, rank
			it, and see how your picks compare with everyone else’s.
		</p>
		<div class="row">
			<a class="btn" href="/quick">Make a tier list</a>
			<a class="btn btn-secondary" href="/templates">Browse templates</a>
		</div>
		<form class="search" action="/templates" method="GET" role="search">
			<Search size={18} aria-hidden="true" />
			<label class="visually-hidden" for="hero-search">Search templates</label>
			<input
				id="hero-search"
				name="q"
				type="search"
				placeholder="Search templates, like “pizza toppings”"
				autocomplete="off"
			/>
		</form>
	</div>

	<div class="board" aria-hidden="true">
		{#each boardRows as row (row.label)}
			<div class="board-row">
				<span class="board-label" style:background={row.color}>{row.label}</span
				>
				<div class="board-items">
					{#each row.tiles as src, i (i)}
						<span class="board-tile"
							>{#if src}<img {src} alt="" loading="lazy" />{/if}</span
						>
					{/each}
				</div>
			</div>
		{/each}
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
	<div class="section-head"><h2>Three ways to rank</h2></div>
	<div class="formats">
		<a class="format" href="/quick">
			<span class="format-art" aria-hidden="true">
				{#each [["S", "var(--tier-s)", 3], ["A", "var(--tier-a)", 2], ["B", "var(--tier-b)", 1]] as [label, color, n] (label)}
					<span class="art-row">
						<span class="art-label" style:background={color}>{label}</span>
						{#each Array(n) as _, i (i)}<span class="art-tile"></span>{/each}
					</span>
				{/each}
			</span>
			<span class="format-text">
				<strong>Tier list</strong>
				<span>Drag every item into a tier, from S down.</span>
			</span>
		</a>
		<a class="format" href="/quick?format=bracket">
			<span class="format-art bracket-art" aria-hidden="true">
				<svg viewBox="0 0 120 64" fill="none" stroke-width="2.5">
					<path
						d="M4 6h22v14H4M4 44h22v14H4M26 13h16v38H26M42 32h22"
						stroke="var(--surface-3)"
					/>
					<path d="M64 32h14" stroke="var(--accent)" />
				</svg>
				<span class="trophy"><Trophy size={22} /></span>
			</span>
			<span class="format-text">
				<strong>Bracket</strong>
				<span>Pick a winner match by match until one is left.</span>
			</span>
		</a>
		<a class="format" href="/quick?format=blind">
			<span class="format-art blind-art" aria-hidden="true">
				<span class="blind-card">?</span>
				<span class="blind-slots">
					{#each [1, 2, 3] as n (n)}<span>{n}</span>{/each}
				</span>
			</span>
			<span class="format-text">
				<strong>Blind ranking</strong>
				<span
					>Items come one at a time. Place each before you see the next.</span
				>
			</span>
		</a>
	</div>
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
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
		gap: 48px;
		align-items: center;
		padding: 32px 0 16px;
	}
	.hero h1 {
		font-size: clamp(2.25rem, 6vw, 3.75rem);
		line-height: 1.02;
		letter-spacing: -0.035em;
		text-wrap: balance;
		margin-bottom: 16px;
	}
	.lead {
		font-size: 1.125rem;
		max-width: 46ch;
		margin: 0 0 24px;
		color: var(--ink-soft);
	}
	.search {
		position: relative;
		display: flex;
		align-items: center;
		margin-top: 20px;
		max-width: 460px;
		color: var(--ink-soft);
	}
	.search :global(svg) {
		position: absolute;
		left: 16px;
		pointer-events: none;
	}
	.search input {
		min-height: 48px;
		padding-left: 44px;
		border-radius: 999px;
		background: var(--surface);
		border-color: var(--line);
		transition:
			border-color 0.12s ease,
			background-color 0.12s ease;
	}
	.search input:hover {
		border-color: var(--surface-3);
	}
	.search input:focus {
		border-color: var(--accent);
		outline: none;
	}

	/* Example board made of real item pictures */
	.board {
		display: grid;
		gap: 6px;
		padding: 10px;
		border-radius: 16px;
		background: var(--surface);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
	}
	.board-row {
		display: flex;
		gap: 6px;
		min-height: 72px;
	}
	.board-label {
		flex: none;
		width: 72px;
		display: grid;
		place-items: center;
		border-radius: 8px;
		color: #14161c;
		font-family: var(--font-display);
		font-size: 1.75rem;
		font-weight: 800;
	}
	.board-items {
		flex: 1;
		display: flex;
		gap: 6px;
		min-width: 0;
		overflow: hidden;
	}
	.board-tile {
		position: relative;
		flex: none;
		width: 72px;
		height: 72px;
		border-radius: 8px;
		overflow: hidden;
		background: var(--surface-3);
	}
	.board-tile img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	/* The three formats */
	.formats {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 14px;
	}
	.format {
		display: grid;
		gap: 14px;
		align-content: start;
		padding: 14px;
		border-radius: var(--radius);
		background: var(--surface);
		text-decoration: none;
		transition: background-color 0.15s ease;
	}
	.format:hover {
		background: var(--surface-2);
	}
	.format-text {
		display: grid;
		gap: 2px;
	}
	.format-text strong {
		font-size: 1rem;
	}
	.format-text span {
		color: var(--ink-soft);
		font-size: 0.875rem;
	}
	.format-art {
		position: relative;
		display: grid;
		align-content: center;
		gap: 5px;
		height: 120px;
		padding: 14px;
		border-radius: var(--radius-small);
		background: var(--bg);
	}
	.art-row {
		display: flex;
		gap: 5px;
	}
	.art-label,
	.art-tile {
		width: 26px;
		height: 26px;
		border-radius: 5px;
	}
	.art-label {
		display: grid;
		place-items: center;
		color: #14161c;
		font-size: 0.75rem;
		font-weight: 800;
	}
	.art-tile {
		background: var(--surface-3);
	}
	.bracket-art svg {
		width: 100%;
		max-width: 180px;
		height: 80px;
	}
	.trophy {
		position: absolute;
		top: 50%;
		left: min(calc(14px + 150px * 0.82), 80%);
		translate: 0 -50%;
		color: var(--accent);
	}
	.blind-art {
		grid-auto-flow: column;
		justify-content: start;
		align-items: center;
		gap: 14px;
	}
	.blind-card {
		display: grid;
		place-items: center;
		width: 62px;
		height: 82px;
		border-radius: 8px;
		background: var(--accent);
		color: var(--accent-ink);
		font-family: var(--font-display);
		font-size: 2rem;
		font-weight: 800;
	}
	.blind-slots {
		display: grid;
		gap: 5px;
	}
	.blind-slots span {
		display: grid;
		place-items: center;
		width: 48px;
		height: 24px;
		border-radius: 5px;
		border: 1.5px dashed var(--surface-3);
		color: var(--ink-soft);
		font-size: 0.75rem;
		font-weight: 700;
	}

	/* Freshly ranked */
	.recent {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 4px 14px;
	}
	.recent a {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px;
		border-radius: var(--radius-small);
		text-decoration: none;
		transition: background-color 0.15s ease;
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

	@media (max-width: 860px) {
		.hero {
			grid-template-columns: minmax(0, 1fr);
			padding-top: 16px;
		}
		.board {
			display: none;
		}
		.formats {
			grid-template-columns: minmax(0, 1fr);
		}
		.format {
			grid-template-columns: 132px minmax(0, 1fr);
			align-items: center;
		}
		.format-art {
			height: 96px;
			padding: 10px;
		}
		.art-label,
		.art-tile {
			width: 20px;
			height: 20px;
		}
		.bracket-art svg {
			height: 60px;
		}
		.trophy {
			left: auto;
			right: 8px;
		}
		.blind-card {
			width: 46px;
			height: 62px;
			font-size: 1.5rem;
		}
		.blind-slots span {
			width: 36px;
			height: 18px;
		}
		.recent {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
