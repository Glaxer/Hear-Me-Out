<script lang="ts">
	import Plus from "@lucide/svelte/icons/plus";
	import Search from "@lucide/svelte/icons/search";
	import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
	import Star from "@lucide/svelte/icons/star";
	import X from "@lucide/svelte/icons/x";
	import TemplateCard from "$lib/components/TemplateCard.svelte";
	import { CATEGORIES } from "$lib/tiers";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	type Filters = {
		q: string;
		category: string;
		sort: string;
		favorites: boolean;
	};

	/** A link to this page with some filters changed (always back to page 1). */
	function filterHref(change: Partial<Filters>, page = 1) {
		const f = { ...data.filters, ...change };
		const params = new URLSearchParams();
		if (f.q) params.set("q", f.q);
		if (f.category) params.set("category", f.category);
		if (f.sort !== "popular") params.set("sort", f.sort);
		if (f.favorites) params.set("favorites", "1");
		if (page > 1) params.set("page", String(page));
		const s = params.toString();
		return s ? `?${s}` : "?";
	}
	const pageHref = (page: number) => filterHref({}, page);

	const SORTS = [
		{ value: "popular", label: "Most ranked" },
		{ value: "new", label: "Newest" }
	];

	const activeCount = $derived(
		(data.filters.category ? 1 : 0) +
			(data.filters.sort !== "popular" ? 1 : 0) +
			(data.filters.favorites ? 1 : 0)
	);

	let sheet = $state<HTMLDialogElement>();
</script>

<svelte:head><title>Templates · Hear Me Out</title></svelte:head>

{#snippet filterLinks(asChips: boolean)}
	<div class="group">
		<span class="group-label">Category</span>
		<div class:chips={asChips} class:links={!asChips}>
			<a
				href={filterHref({ category: "" })}
				aria-current={!data.filters.category ? "true" : undefined}
				>All{#if !asChips}<span class="count">{data.allCount}</span>{/if}</a
			>
			{#each CATEGORIES as c (c)}
				<a
					href={filterHref({ category: c })}
					aria-current={data.filters.category === c ? "true" : undefined}
					>{c}{#if !asChips}<span class="count"
							>{data.categoryCounts[c] ?? 0}</span
						>{/if}</a
				>
			{/each}
		</div>
	</div>
	<div class="group">
		<span class="group-label">Sort</span>
		<div class:chips={asChips} class:links={!asChips} class:radios={!asChips}>
			{#each SORTS as s (s.value)}
				<a
					href={filterHref({ sort: s.value })}
					aria-current={data.filters.sort === s.value ? "true" : undefined}
					>{s.label}</a
				>
			{/each}
		</div>
	</div>
	{#if data.user}
		<a
			class="favorites-toggle"
			href={filterHref({ favorites: !data.filters.favorites })}
			aria-current={data.filters.favorites ? "true" : undefined}
			><Star
				size={16}
				strokeWidth={2.25}
				fill={data.filters.favorites ? "currentColor" : "none"}
			/> Only favorites</a
		>
	{/if}
{/snippet}

<div class="head">
	<h1>Templates</h1>
	{#if data.user}<a class="btn" href="/templates/new"
			><Plus size={18} strokeWidth={2.5} /> New template</a
		>{/if}
</div>

<div class="layout">
	<aside class="sidebar" aria-label="Filters">
		{@render filterLinks(false)}
	</aside>

	<div class="results">
		<div class="search-row">
			<form class="search" method="GET" role="search" data-sveltekit-keepfocus>
				<Search size={20} aria-hidden="true" />
				<input
					type="search"
					name="q"
					placeholder="Search templates…"
					value={data.filters.q}
					aria-label="Search templates"
				/>
				{#if data.filters.category}<input
						type="hidden"
						name="category"
						value={data.filters.category}
					/>{/if}
				{#if data.filters.sort !== "popular"}<input
						type="hidden"
						name="sort"
						value={data.filters.sort}
					/>{/if}
				{#if data.filters.favorites}<input
						type="hidden"
						name="favorites"
						value="1"
					/>{/if}
			</form>
			<button
				class="filter-button"
				type="button"
				aria-label="Filters"
				onclick={() => sheet?.showModal()}
				><SlidersHorizontal size={18} />{#if activeCount}<span
						class="filter-count">{activeCount}</span
					>{/if}</button
			>
			<span class="count muted"
				>{data.total} {data.total === 1 ? "template" : "templates"}</span
			>
		</div>

		<div class="active">
			{#if data.filters.category}<a
					class="active-chip"
					href={filterHref({ category: "" })}
					aria-label="Remove the {data.filters.category} filter"
					>{data.filters.category} <X size={14} strokeWidth={2.5} /></a
				>{/if}
			{#if data.filters.favorites}<a
					class="active-chip"
					href={filterHref({ favorites: false })}
					aria-label="Show all templates, not only favorites"
					>Favorites <X size={14} strokeWidth={2.5} /></a
				>{/if}
			<span class="count muted"
				>{data.total} {data.total === 1 ? "template" : "templates"}</span
			>
		</div>

		{#if data.templates.length}
			<div class="card-grid">
				{#each data.templates as template (template.id)}
					<TemplateCard
						{template}
						previewItems={template.template_items}
						favorite={data.favoriteIds.includes(template.id)}
						canFavorite={!!data.user}
					/>
				{/each}
			</div>
		{:else}
			<p class="empty">
				{#if data.filters.favorites && !data.filters.q && !data.filters.category}
					No favorites yet. Press the star on a template to find it here.
				{:else}
					Nothing found.
					{#if data.user}<a href="/templates/new">Make a template for it?</a
						>{/if}
				{/if}
			</p>
		{/if}

		{#if data.pageCount > 1}
			<nav class="pager" aria-label="Pages">
				{#if data.page > 1}<a
						class="btn btn-secondary btn-small"
						href={pageHref(data.page - 1)}>← Previous</a
					>{/if}
				<span class="muted">Page {data.page} of {data.pageCount}</span>
				{#if data.page < data.pageCount}<a
						class="btn btn-secondary btn-small"
						href={pageHref(data.page + 1)}>Next →</a
					>{/if}
			</nav>
		{/if}
	</div>
</div>

<!-- Phones: the filters live in a sheet from the bottom -->
<dialog
	class="sheet"
	bind:this={sheet}
	aria-labelledby="filters-title"
	onclick={(e) => e.target === sheet && sheet?.close()}
>
	<div class="sheet-inner">
		<span class="handle" aria-hidden="true"></span>
		<div class="sheet-head">
			<h2 id="filters-title">Filters</h2>
			{#if activeCount}<a
					href={filterHref({
						category: "",
						sort: "popular",
						favorites: false
					})}>Reset</a
				>{/if}
		</div>
		{@render filterLinks(true)}
		<button class="btn" type="button" onclick={() => sheet?.close()}
			>Show {data.total} {data.total === 1 ? "template" : "templates"}</button
		>
	</div>
</dialog>

<style>
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		margin-bottom: 20px;
	}
	.head h1 {
		margin: 0;
		font-size: clamp(2rem, 5vw, 2.75rem);
	}
	.layout {
		display: grid;
		grid-template-columns: 220px minmax(0, 1fr);
		gap: 28px;
		align-items: start;
	}
	.sidebar {
		position: sticky;
		top: 88px;
		display: grid;
		gap: 20px;
	}
	.group {
		display: grid;
		gap: 6px;
	}
	.group-label {
		padding: 0 12px;
		color: var(--ink-soft);
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.links {
		display: grid;
		gap: 2px;
	}
	.links a {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 12px;
		border-radius: var(--radius-small);
		color: #c9c9cf;
		text-decoration: none;
		transition:
			background-color 0.12s ease,
			color 0.12s ease;
	}
	.links a:hover {
		background: var(--surface);
		color: var(--ink);
	}
	.links .count {
		margin-left: auto;
		color: var(--ink-faint);
		font-size: 0.8125rem;
		font-variant-numeric: tabular-nums;
	}
	.links a[aria-current] {
		background: var(--surface);
		color: var(--ink);
		font-weight: 600;
	}
	/* Sort shows as round radio dots */
	.radios a::before {
		content: "";
		flex: none;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		border: 2px solid #4a4b52;
		box-sizing: border-box;
	}
	.radios a[aria-current] {
		background: none;
	}
	.radios a[aria-current]::before {
		border-color: var(--accent);
		background: radial-gradient(circle, var(--accent) 0 4px, transparent 4.5px);
	}
	.favorites-toggle {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 12px;
		border-radius: var(--radius-small);
		border: 2px solid var(--line);
		font-weight: 600;
		text-decoration: none;
		transition: border-color 0.12s ease;
	}
	.favorites-toggle:hover {
		border-color: var(--surface-3);
	}
	.favorites-toggle[aria-current] {
		border-color: var(--star);
	}
	.favorites-toggle[aria-current] :global(svg) {
		color: var(--star);
	}
	.results {
		display: grid;
		gap: 16px;
		min-width: 0;
	}
	.search-row {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.search {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0;
		padding: 0 16px;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--surface);
		color: var(--ink-soft);
		transition: border-color 0.12s ease;
	}
	.search:focus-within {
		border-color: var(--accent);
	}
	.search input {
		min-height: 44px;
		padding: 0;
		border: none;
		background: transparent;
	}
	.search input:focus {
		outline: none;
	}
	.count {
		font-size: 0.875rem;
		white-space: nowrap;
	}
	.filter-button {
		position: relative;
		display: none;
		place-items: center;
		flex: none;
		width: 48px;
		height: 48px;
		padding: 0;
		border-radius: 50%;
		border: 2px solid var(--line);
		background: var(--surface);
		color: var(--ink);
		cursor: pointer;
	}
	.filter-count {
		position: absolute;
		top: -2px;
		right: -2px;
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 0.6875rem;
		font-weight: 800;
	}
	.active {
		display: none;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	.active .count {
		margin-left: auto;
	}
	.active-chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 36px;
		padding: 0 14px;
		border-radius: 999px;
		background: var(--ink);
		color: #14161c;
		font-weight: 600;
		font-size: 0.875rem;
		text-decoration: none;
	}
	.card-grid {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
		margin: 0 -8px;
	}
	.pager {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 16px;
		margin-top: 16px;
	}

	.sheet {
		margin: auto 0 0;
		width: 100%;
		max-width: 100%;
		padding: 0;
		border: none;
		border-radius: 20px 20px 0 0;
		background: var(--surface-deep);
		color: var(--ink);
	}
	.sheet::backdrop {
		background: rgb(0 0 0 / 0.6);
	}
	.sheet-inner {
		display: grid;
		gap: 14px;
		padding: 10px 16px 20px;
	}
	.handle {
		justify-self: center;
		width: 40px;
		height: 5px;
		border-radius: 999px;
		background: var(--surface-3);
	}
	.sheet-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.sheet-head h2 {
		margin: 0;
		font-size: 1.375rem;
	}
	.sheet-head a {
		color: var(--ink-soft);
		font-size: 0.875rem;
	}
	.sheet .group-label {
		padding: 0;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chips a {
		display: inline-flex;
		align-items: center;
		height: 38px;
		padding: 0 16px;
		border-radius: 999px;
		background: var(--surface);
		font-weight: 600;
		font-size: 0.9375rem;
		text-decoration: none;
	}
	.chips a[aria-current] {
		background: var(--ink);
		color: #14161c;
	}

	@media (max-width: 760px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.sidebar {
			display: none;
		}
		.filter-button {
			display: grid;
		}
		.search-row .count {
			display: none;
		}
		.active {
			display: flex;
		}
		.card-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.head .btn {
			min-height: 40px;
			padding: 6px 16px;
			font-size: 0.9375rem;
		}
	}
	@media (min-width: 761px) {
		.sheet {
			display: none;
		}
	}
</style>
