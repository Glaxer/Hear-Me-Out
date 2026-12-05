<script lang="ts">
	import ChevronLeft from "@lucide/svelte/icons/chevron-left";
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import { roundCount, roundName, type Match } from "$lib/bracket";
	import { imageUrl } from "$lib/images";
	import type { TemplateItem } from "$lib/types";

	/**
	 * Your bracket, one round at a time: the matches of a round with your picks. Clicking a
	 * match goes to it, to change the pick. Fits a phone without scrolling sideways.
	 */
	let {
		all,
		items,
		round = $bindable(0),
		current = null,
		onselect
	}: {
		all: Match[];
		items: TemplateItem[];
		round?: number;
		/** The match being picked right now, highlighted. */
		current?: number | null;
		onselect: (index: number) => void;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const size = $derived(all.length + 1);
	const rounds = $derived(roundCount(size));
	const shown = $derived(all.filter((m) => m.round === round));
	const playable = $derived(shown.filter((m) => !m.bye));
	const picked = $derived(playable.filter((m) => m.winner).length);
</script>

{#snippet side(id: string | null, state: "won" | "lost" | "open")}
	{@const item = id ? byId.get(id) : undefined}
	{@const src = imageUrl(item?.image_path ?? null)}
	<span class="side {state}">
		<span class="pic"
			>{#if src}<img {src} alt="" />{/if}</span
		>
		<span class="name"
			>{item?.label ?? (id === null ? "To be decided" : "?")}</span
		>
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
		<span class="muted"
			>Round {round + 1} of {rounds}{#if playable.length}{" · "}{picked} of {playable.length}
				picked{/if}</span
		>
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
		{@const open = !m.bye && !!m.a && !!m.b}
		<li>
			<button
				type="button"
				class="match"
				class:current={current === m.index}
				disabled={!open}
				onclick={() => onselect(m.index)}
				aria-label={open
					? `${byId.get(m.a!)?.label} against ${byId.get(m.b!)?.label}${m.winner ? `, you picked ${byId.get(m.winner)?.label}` : ""}. Change this pick`
					: undefined}
			>
				{#if m.bye}
					{@render side(m.a ?? m.b, "won")}
				{:else}
					{@render side(
						m.a,
						m.winner ? (m.winner === m.a ? "won" : "lost") : "open"
					)}
					{@render side(
						m.b,
						m.winner ? (m.winner === m.b ? "won" : "lost") : "open"
					)}
				{/if}
			</button>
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
		text-align: center;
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
	.match {
		display: grid;
		gap: 4px;
		width: 100%;
		padding: 6px;
		border-radius: 10px;
		border: 2px solid var(--line);
		background: var(--surface-deep);
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
		transition: border-color 0.12s ease;
	}
	.match:hover:not(:disabled) {
		border-color: var(--surface-3);
	}
	.match:disabled {
		cursor: default;
	}
	.match.current {
		border-color: var(--accent);
	}
	.side {
		display: grid;
		grid-template-columns: 30px minmax(0, 1fr);
		align-items: center;
		gap: 10px;
		font-size: 0.875rem;
	}
	.side.won {
		font-weight: 700;
	}
	.side.lost {
		color: var(--ink-faint);
	}
	.pic {
		position: relative;
		width: 30px;
		height: 30px;
		border-radius: 6px;
		overflow: hidden;
		background: var(--surface-2);
	}
	.side.lost .pic {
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
</style>
