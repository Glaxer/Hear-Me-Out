<script lang="ts">
	import ChevronLeft from "@lucide/svelte/icons/chevron-left";
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import { roundCount, roundName, type ConsensusMatch } from "$lib/bracket";
	import { imageUrl } from "$lib/images";
	import type { TemplateItem } from "$lib/types";

	/** Everyone's bracket, one round at a time: the most picked winner of each match. */
	let {
		matches,
		items,
		total
	}: {
		matches: ConsensusMatch[];
		items: TemplateItem[];
		total: number;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const size = $derived(matches.length + 1);
	const rounds = $derived(roundCount(size));
	let round = $state(0);
	const shown = $derived(matches.filter((m) => m.round === round));
	const percent = (count: number) =>
		total ? `${Math.round((count / total) * 100)}%` : "";
</script>

{#snippet side(id: string | null, won: boolean, share: string)}
	{@const item = id ? byId.get(id) : null}
	{@const src = imageUrl(item?.image_path ?? null)}
	<span class="side" class:won>
		<span class="pic"
			>{#if src}<img {src} alt="" />{/if}</span
		>
		<span class="name">{item?.label ?? "Bye"}</span>
		{#if share}<span class="share">{share}</span>{/if}
	</span>
{/snippet}

<div class="rounds">
	<button
		type="button"
		class="nav"
		disabled={round === 0}
		onclick={() => round--}
		aria-label="Previous round"><ChevronLeft size={18} /></button
	>
	<div class="round-name" aria-live="polite">
		<strong>{roundName(size, round)}</strong>
		<span class="muted">Round {round + 1} of {rounds}</span>
	</div>
	<button
		type="button"
		class="nav"
		disabled={round === rounds - 1}
		onclick={() => round++}
		aria-label="Next round"><ChevronRight size={18} /></button
	>
</div>

<ul class="matches">
	{#each shown as m (m.index)}
		{@const loser = m.winner === m.a ? m.b : m.a}
		<li>
			{@render side(m.winner, true, m.bye ? "" : percent(m.count))}
			{#if !m.bye}{@render side(loser, false, "")}{/if}
		</li>
	{/each}
</ul>

<style>
	.rounds {
		display: grid;
		grid-template-columns: 36px 1fr 36px;
		align-items: center;
		gap: 8px;
		margin-bottom: 12px;
	}
	.nav {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		padding: 0;
		border-radius: 999px;
		border: 2px solid var(--surface-3);
		background: transparent;
		color: var(--ink);
		cursor: pointer;
		transition:
			border-color 0.12s ease,
			background 0.12s ease;
	}
	.nav:hover:not(:disabled) {
		border-color: var(--ink-soft);
		background: var(--surface-2);
	}
	.nav:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.round-name {
		display: grid;
		justify-items: center;
		gap: 2px;
	}
	.round-name .muted {
		font-size: 0.8125rem;
	}
	.matches {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	li {
		display: grid;
		gap: 4px;
		padding: 6px;
		border-radius: 10px;
		border: 2px solid var(--line);
		background: var(--surface-deep);
	}
	.side {
		display: grid;
		grid-template-columns: 30px minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		padding-right: 4px;
		color: var(--ink-faint);
		font-size: 0.875rem;
	}
	.side.won {
		color: var(--ink);
		font-weight: 700;
	}
	.pic {
		position: relative;
		width: 30px;
		height: 30px;
		border-radius: 6px;
		overflow: hidden;
		background: var(--surface-2);
	}
	.side:not(.won) .pic {
		opacity: 0.5;
	}
	.pic img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.share {
		color: var(--accent);
		font-size: 0.8125rem;
		font-weight: 700;
	}
</style>
