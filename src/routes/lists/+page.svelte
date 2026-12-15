<script lang="ts">
	import Zap from "@lucide/svelte/icons/zap";
	import Avatar from "$lib/components/Avatar.svelte";
	import ListCard from "$lib/components/ListCard.svelte";
	import { page } from "$app/state";
	import type { TemplateFormat } from "$lib/types";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const FILTERS: { format: TemplateFormat; label: string; noun: string }[] = [
		{ format: "tier_list", label: "Tier lists", noun: "tier list" },
		{ format: "bracket", label: "Brackets", noun: "bracket" },
		{ format: "blind", label: "Blind", noun: "blind ranking" },
		{ format: "koth", label: "King of the hill", noun: "king of the hill" }
	];
	const formatOf = (list: PageData["lists"][number]): TemplateFormat =>
		list.templates?.format ?? "tier_list";
	const counts = $derived(
		FILTERS.map((f) => ({
			...f,
			count: data.lists.filter((l) => formatOf(l) === f.format).length
		})).filter((f) => f.count > 0)
	);
	// ?format=bracket: a link, so the filter survives going back from a list
	const active = $derived(
		counts.find((f) => f.format === page.url.searchParams.get("format"))
			?.format ?? null
	);
	const shown = $derived(
		active ? data.lists.filter((l) => formatOf(l) === active) : data.lists
	);
</script>

<svelte:head><title>My tier lists · Hear Me Out</title></svelte:head>

<div class="band band-top head">
	<div class="head-inner">
		<a class="back-pill back" href="/me"
			><span class="arrow" aria-hidden="true">←</span><span class="label"
				>Back to {data.username ?? "My page"}</span
			></a
		>
		<span class="av-big"
			><Avatar name={data.username} path={data.avatarPath} size={140} /></span
		>
		<span class="av-small"
			><Avatar name={data.username} path={data.avatarPath} size={72} /></span
		>
		<div class="head-text">
			<a class="back-pill back back-desktop" href="/me"
				><span class="arrow" aria-hidden="true">←</span><span class="label"
					>Back to {data.username ?? "My page"}</span
				></a
			>
			<h1>My tier lists</h1>
			<p class="muted">
				{data.lists.length
					? `${data.lists.length} ${data.lists.length === 1 ? "tier list" : "tier lists"}`
					: "No tier lists yet"}{#if counts.length > 1}<span class="breakdown"
						>{" · "}{counts
							.map((f) => `${f.count} ${f.noun}${f.count === 1 ? "" : "s"}`)
							.join(", ")}</span
					>{/if}
			</p>
		</div>
		<div class="actions">
			<a class="btn" href="/templates">Find something to rank</a>
			<a class="btn btn-secondary" href="/quick"
				><Zap size={16} strokeWidth={2.4} /> Quick tier list</a
			>
		</div>
	</div>
</div>

{#if data.lists.length}
	{#if counts.length > 1}
		<nav class="filters" aria-label="Show">
			<a
				class="filter"
				href="/lists"
				data-sveltekit-noscroll
				data-sveltekit-replacestate
				aria-current={active ? undefined : "page"}>All {data.lists.length}</a
			>
			{#each counts as f (f.format)}
				<a
					class="filter"
					href="?format={f.format}"
					data-sveltekit-noscroll
					data-sveltekit-replacestate
					aria-current={active === f.format ? "page" : undefined}>{f.label}</a
				>
			{/each}
		</nav>
	{/if}
	<div class="list-grid">
		{#each shown as list (list.id)}
			<ListCard {list} />
		{/each}
	</div>
{:else}
	<div class="empty-state">
		<span class="bars" aria-hidden="true">
			<span style:background="var(--tier-s)"></span>
			<span style:background="var(--tier-a)"></span>
			<span style:background="var(--tier-b)"></span>
		</span>
		<h2>Nothing ranked yet</h2>
		<p class="muted">
			Rank one of the templates, or make a quick one from your own pictures.
			Your tier lists show up here.
		</p>
	</div>
{/if}

<style>
	.head {
		margin-bottom: 28px;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-bottom: 18px;
	}
	.filter {
		padding: 8px 14px;
		border-radius: 999px;
		background: var(--surface);
		color: var(--ink);
		font-size: 0.9375rem;
		font-weight: 600;
		text-decoration: none;
		transition: background 0.12s ease;
	}
	.filter:hover {
		background: var(--surface-2);
	}
	.filter[aria-current="page"] {
		background: var(--ink);
		color: var(--bg);
	}
	.head-inner {
		display: flex;
		align-items: flex-end;
		gap: 24px;
		padding: 32px 0;
	}
	.back {
		justify-self: start;
	}
	.head-inner > .back,
	.av-small {
		display: none;
	}
	.head-text {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 8px;
		justify-items: start;
	}
	.head h1 {
		margin: 0;
		font-size: clamp(2rem, 6vw, 4rem);
		line-height: 1;
	}
	.head p {
		margin: 0;
		font-size: 0.875rem;
	}
	.actions {
		display: flex;
		gap: 8px;
	}
	.list-grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 10px;
	}
	.empty-state {
		display: grid;
		justify-items: center;
		gap: 14px;
		padding: 48px 20px;
		border-radius: 16px;
		border: 2px dashed var(--line);
		text-align: center;
	}
	.empty-state h2,
	.empty-state p {
		margin: 0;
	}
	.empty-state p {
		max-width: 360px;
	}
	.bars {
		display: grid;
		gap: 6px;
		justify-items: start;
	}
	.bars span {
		height: 14px;
		border-radius: 4px;
		opacity: 0.85;
	}
	.bars span:nth-child(1) {
		width: 120px;
	}
	.bars span:nth-child(2) {
		width: 90px;
	}
	.bars span:nth-child(3) {
		width: 60px;
	}
	@media (max-width: 900px) {
		.list-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 760px) {
		.breakdown {
			display: none;
		}
		.head-inner {
			flex-direction: column;
			align-items: center;
			gap: 10px;
			padding: 20px 0 24px;
			text-align: center;
		}
		.head-inner > .back {
			display: inline-flex;
			align-self: flex-start;
			max-width: 100%;
		}
		.back-desktop,
		.av-big {
			display: none;
		}
		.av-small {
			display: block;
		}
		.head-text {
			justify-items: center;
		}
		.head h1 {
			font-size: 2rem;
		}
		.actions {
			align-self: stretch;
		}
		.actions .btn {
			flex: 1 1 auto;
			min-height: 44px;
			padding: 0 12px;
			font-size: 0.875rem;
			white-space: nowrap;
		}
	}
</style>
