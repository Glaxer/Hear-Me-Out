<script lang="ts">
	import Trophy from "@lucide/svelte/icons/trophy";
	import ArrowLeft from "@lucide/svelte/icons/arrow-left";
	import GitFork from "@lucide/svelte/icons/git-fork";
	import { untrack } from "svelte";
	import { pushState } from "$app/navigation";
	import { page } from "$app/state";
	import RoundPanel from "./RoundPanel.svelte";
	import { imageUrl } from "$lib/images";
	import {
		champion,
		emptyPicks,
		matches,
		nextOpenMatch,
		pick,
		playableCount,
		roundName,
		type Picks,
		type Slot
	} from "$lib/bracket";
	import BracketView from "./BracketView.svelte";
	import type { TemplateItem } from "$lib/types";

	/**
	 * Filling out a bracket, one match at a time: two big cards, tap the winner, and the next
	 * match comes up. Beside it (on phones behind "Bracket") your bracket round by round;
	 * tapping a match there goes back to it to change the pick (later picks that depended on
	 * it are cleared). When every match is picked: your champion, and your whole bracket.
	 */
	let {
		items,
		seed,
		initialPicks = null,
		onchange
	}: {
		items: TemplateItem[];
		seed: Slot[];
		initialPicks?: Picks | null;
		/** Called after every pick (e.g. to keep a draft). */
		onchange?: (picks: Picks) => void;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	// The editor owns the picks after the first render
	let picks = $state.raw<Picks>(
		untrack(() =>
			initialPicks && initialPicks.length === seed.length - 1
				? matches(seed, initialPicks).map((m) => m.winner)
				: emptyPicks(seed)
		)
	);
	/** The match on screen; null when every match is picked (shows the champion). */
	let currentIndex = $state<number | null>(
		untrack(() => nextOpenMatch(seed, picks)?.index ?? null)
	);

	const all = $derived(matches(seed, picks));
	const current = $derived(
		currentIndex === null ? null : (all[currentIndex] ?? null)
	);
	const total = $derived(playableCount(seed));
	const done = $derived(all.filter((m) => !m.bye && m.winner).length);
	const playable = $derived(all.filter((m) => !m.bye));
	const winner = $derived(champion(picks));
	/** The played matches (no byes) in the current match's round, for "Match 2 of 4". */
	const roundMatches = $derived(
		current ? playable.filter((m) => m.round === current.round) : []
	);

	/** Brief highlight on the chosen card before moving on, so the tap feels confirmed. */
	let chosen = $state<string | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	/** Earlier picks, newest last, for "Undo last pick". */
	let history = $state.raw<{ picks: Picks; index: number }[]>([]);

	function choose(itemId: string) {
		if (!current || chosen) return;
		chosen = itemId;
		const index = current.index;
		clearTimeout(timer);
		timer = setTimeout(() => {
			history = [...history, { picks, index }];
			picks = pick(seed, picks, index, itemId);
			onchange?.(picks);
			chosen = null;
			currentIndex = nextOpenMatch(seed, picks)?.index ?? null;
		}, 180);
	}

	/** Back to the match before this one (by order of play). */
	function previous() {
		const at =
			currentIndex === null
				? playable.length
				: playable.findIndex((m) => m.index === currentIndex);
		for (let i = Math.min(at, playable.length) - 1; i >= 0; i--) {
			const m = playable[i];
			if (m.a && m.b) {
				currentIndex = m.index;
				return;
			}
		}
	}

	function undo() {
		const last = history.at(-1);
		if (!last) return;
		history = history.slice(0, -1);
		picks = last.picks;
		onchange?.(picks);
		currentIndex = last.index;
	}

	function goTo(index: number) {
		currentIndex = index;
		document
			.getElementById("bracket-match")
			?.scrollIntoView({ behavior: "smooth", block: "nearest" });
	}

	/** The round shown in the panel: follows the match being picked, arrows look around. */
	let panelRound = $state(0);
	$effect(() => {
		const round = current?.round ?? (winner ? all.at(-1)!.round : null);
		if (round !== null) untrack(() => (panelRound = round));
	});

	// Phones: your bracket opens as its own screen; the back button closes it
	const screenOpen = $derived(!!page.state.bracketScreen);
	function openScreen() {
		// Finished: read it from the first round; otherwise the round being picked
		if (winner) panelRound = 0;
		pushState("", { bracketScreen: true });
	}
	function pickFromScreen(index: number) {
		window.history.back();
		goTo(index);
	}

	/** The champion's road: who it beat in which round. */
	const road = $derived(
		winner
			? all
					.filter((m) => !m.bye && m.winner === winner)
					.map((m) => ({
						index: m.index,
						beat: m.a === winner ? m.b : m.a,
						round: roundName(seed.length, m.round)
					}))
			: []
	);

	function onKeydown(e: KeyboardEvent) {
		if (!current?.a || !current.b) return;
		const target = e.target as HTMLElement;
		if (target.closest("input, textarea, select")) return;
		if (e.key === "ArrowLeft" || e.key === "1") choose(current.a);
		if (e.key === "ArrowRight" || e.key === "2") choose(current.b);
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#snippet card(id: string, side: "a" | "b")}
	{@const item = byId.get(id)}
	<button
		type="button"
		class="pick-card"
		class:chosen={chosen === id}
		class:faded={chosen !== null && chosen !== id}
		onclick={() => choose(id)}
		aria-label="Pick {item?.label ?? 'this item'}"
		aria-keyshortcuts={side === "a" ? "ArrowLeft" : "ArrowRight"}
	>
		<span class="pick-img">
			{#if item?.image_path}
				<img
					src={imageUrl(item.full_image_path ?? item.image_path)}
					alt=""
					draggable="false"
				/>
			{:else}
				<span class="pick-text-only">{item?.label ?? "?"}</span>
			{/if}
		</span>
		{#if item?.image_path}
			<span class="pick-label">{item.label}</span>
		{/if}
	</button>
{/snippet}

<div class="bracket-editor">
	<div class="progress-row">
		<p class="muted progress-text">
			{done} of {total} matches picked
		</p>
		<div
			class="progress"
			class:segmented={total > 1 && total <= 15}
			style:--segs={total}
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={total}
			aria-valuenow={done}
			aria-label="Matches picked"
		>
			<span style:width="{total ? (done / total) * 100 : 0}%"></span>
		</div>
	</div>

	{#if current && current.a && current.b}
		<div class="layout">
			<div class="stage card" id="bracket-match">
				<div class="stage-head">
					<button
						type="button"
						class="link-button muted"
						onclick={previous}
						disabled={playable[0]?.index === current.index}>← Back</button
					>
					<p class="round-label">
						<strong>{roundName(seed.length, current.round)}</strong>
						{#if roundMatches.length > 1}
							<span class="muted"
								>· <span class="word">Match{" "}</span>{roundMatches.findIndex(
									(m) => m.index === current.index
								) + 1} of {roundMatches.length}</span
							>
						{/if}
					</p>
					<button
						type="button"
						class="link-button muted phone-only"
						onclick={openScreen}>Bracket</button
					>
				</div>
				<p class="ask">Which one wins?</p>
				<div class="versus">
					{@render card(current.a, "a")}
					<span class="vs" aria-hidden="true">vs</span>
					{@render card(current.b, "b")}
				</div>
				<p class="muted hint">
					<span class="touch-hint">Tap the winner.</span><span
						class="mouse-hint">Click the winner, or press ← or →.</span
					>{#if history.length}{" "}<button
							type="button"
							class="link-button"
							onclick={undo}>Undo last pick</button
						>{/if}
				</p>
			</div>
			<aside class="card side-panel" aria-label="Your bracket">
				<RoundPanel
					{all}
					{items}
					bind:round={panelRound}
					current={currentIndex}
					onselect={goTo}
				/>
				<p class="muted panel-hint">
					Click a match to change your pick. Use the arrows to see the other
					rounds.
				</p>
			</aside>
		</div>
	{:else if winner && byId.get(winner)}
		{@const item = byId.get(winner)!}
		<div class="layout finished">
			<section class="card whole" aria-labelledby="whole-heading">
				<div class="whole-head">
					<h3 id="whole-heading">Your bracket</h3>
					<span class="muted">Click any match to change your pick</span>
				</div>
				<BracketView
					{seed}
					{picks}
					{items}
					current={null}
					onselect={goTo}
					showChampion={false}
				/>
			</section>
			<div class="champion-col">
				<div class="card winner" id="bracket-match">
					<span class="trophy" aria-hidden="true"><Trophy /></span>
					<p class="muted">Your champion</p>
					<span class="winner-pic">
						{#if item.image_path}
							<img
								src={imageUrl(item.full_image_path ?? item.image_path)}
								alt=""
							/>
						{:else}
							<span class="pick-text-only">{item.label}</span>
						{/if}
					</span>
					<h2>{item.label}</h2>
					<p class="muted small">
						All {total} matches picked.{#if history.length}{" "}<button
								type="button"
								class="link-button"
								onclick={undo}>Undo last pick</button
							>{/if}
					</p>
				</div>
				<button
					type="button"
					class="btn btn-secondary see-whole phone-only"
					onclick={openScreen}
					><GitFork size={18} aria-hidden="true" /> See your whole bracket</button
				>
				{#if road.length}
					<div class="card road">
						<p class="muted road-title">How it got there</p>
						<ul>
							{#each road as step (step.index)}
								{@const beaten = step.beat ? byId.get(step.beat) : undefined}
								<li>
									<span class="road-pic"
										>{#if beaten?.image_path}<img
												src={imageUrl(beaten.image_path)}
												alt=""
											/>{/if}</span
									>
									<strong>beat {beaten?.label ?? "?"}</strong>
									<span class="muted">{step.round}</span>
								</li>
							{/each}
						</ul>
					</div>
				{/if}
			</div>
		</div>
	{:else}
		<p class="muted">Pick the earlier matches first.</p>
	{/if}

	{#if screenOpen}
		<div
			class="bracket-screen"
			role="dialog"
			aria-modal="true"
			aria-labelledby="bracket-screen-heading"
		>
			<div class="container">
				<button
					type="button"
					class="back link-button"
					onclick={() => window.history.back()}
					><ArrowLeft size={16} />
					{winner ? "Back to your champion" : "Back to the match"}</button
				>
				<h2 id="bracket-screen-heading">Your bracket</h2>
				{#if winner && byId.get(winner)}
					{@const item = byId.get(winner)!}
					<div class="screen-champion">
						<span class="road-pic"
							>{#if item.image_path}<img
									src={imageUrl(item.image_path)}
									alt=""
								/>{/if}</span
						>
						<span class="champion-text">
							<span class="muted">Champion</span>
							<strong>{item.label}</strong>
						</span>
					</div>
				{/if}
				<RoundPanel
					{all}
					{items}
					bind:round={panelRound}
					current={currentIndex}
					onselect={pickFromScreen}
				/>
				<p class="muted panel-hint">
					Tap a match to change your pick. Use the arrows for the other rounds.
				</p>
			</div>
		</div>
	{/if}
</div>

<style>
	.bracket-editor {
		display: grid;
		/* minmax(0, …): the wide bracket below scrolls instead of stretching the page */
		grid-template-columns: minmax(0, 1fr);
		gap: 16px;
	}
	.progress-row {
		display: grid;
		gap: 6px;
	}
	.progress-text {
		margin: 0;
		font-size: 0.875rem;
	}
	.progress {
		height: 6px;
		border-radius: 999px;
		background: var(--surface-2);
		overflow: hidden;
	}
	.progress span {
		display: block;
		height: 100%;
		background: var(--accent);
		transition: width 0.2s ease;
	}
	.stage {
		display: grid;
		gap: 12px;
		scroll-margin: 80px;
	}
	.stage-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		min-height: 28px;
	}
	.round-label {
		margin: 0;
		font-size: 0.9375rem;
	}
	.ask {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.375rem;
		font-weight: 800;
		text-align: center;
	}
	.versus {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: stretch;
		gap: 12px;
		width: 100%;
		/* As big as possible while both portrait cards still fit on the screen:
		   card height ≈ 1.5 × card width, leaving room for the heading above */
		max-width: min(760px, calc((100svh - 300px) * 1.33 + 60px));
		min-width: min(100%, 300px);
		margin: 0 auto;
	}
	.vs {
		align-self: center;
		font-family: var(--font-display);
		font-weight: 800;
		color: var(--ink-soft);
	}
	.pick-card {
		display: grid;
		grid-template-rows: auto 1fr;
		align-content: start;
		gap: 8px;
		padding: 8px;
		border: 2px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			border-color 0.12s ease,
			transform 0.12s ease,
			opacity 0.12s ease;
		-webkit-tap-highlight-color: transparent;
	}
	.pick-card:hover {
		border-color: var(--surface-3);
	}
	.pick-card:active {
		transform: scale(0.98);
	}
	.pick-card.chosen {
		border-color: var(--accent);
	}
	.pick-card.faded {
		opacity: 0.4;
	}
	/* Portrait, like a poster or cover (2:3); other shapes are shown whole */
	.pick-img {
		position: relative;
		display: grid;
		place-items: center;
		aspect-ratio: 2 / 3;
		border-radius: var(--radius-small);
		background: var(--surface-2);
		overflow: hidden;
	}
	.pick-img img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.mouse-hint {
		display: none;
	}
	@media (hover: hover) and (pointer: fine) {
		.touch-hint {
			display: none;
		}
		.mouse-hint {
			display: inline;
		}
	}
	.pick-text-only {
		padding: 12px;
		font-family: var(--font-display);
		font-size: 1.25rem;
		font-weight: 800;
		text-align: center;
		overflow-wrap: anywhere;
	}
	.pick-label {
		font-weight: 700;
		line-height: 1.25;
		text-align: center;
		overflow-wrap: anywhere;
	}
	.hint {
		margin: 0;
		font-size: 0.8125rem;
		text-align: center;
	}
	.winner {
		display: grid;
		justify-items: center;
		gap: 8px;
		padding: 20px 16px;
		text-align: center;
	}
	.winner p,
	.winner h2 {
		margin: 0;
	}

	.trophy {
		font-size: 2.5rem;
		line-height: 1;
	}
	/* The duel (or your bracket) beside the round panel (or your champion) */
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 16px;
		align-items: start;
	}
	.side-panel {
		display: block;
		padding: 16px;
	}
	.panel-hint {
		margin: 12px 0 0;
		font-size: 0.8125rem;
	}
	.phone-only {
		display: none;
	}
	.whole {
		min-width: 0;
		display: block;
	}
	.whole-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 12px;
	}
	.whole-head h3 {
		margin: 0;
		font-family: var(--font-body);
		font-size: 1.0625rem;
		font-weight: 700;
		letter-spacing: 0;
	}
	.whole-head .muted {
		font-size: 0.8125rem;
	}
	.champion-col {
		display: grid;
		gap: 12px;
	}
	.winner-pic {
		display: grid;
		place-items: center;
		width: min(200px, 60vw);
		aspect-ratio: 2 / 3;
		border-radius: var(--radius);
		background: var(--surface-2);
		box-shadow: 0 0 0 3px var(--accent);
		overflow: hidden;
	}
	.winner-pic img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.small {
		font-size: 0.875rem;
	}
	.see-whole {
		width: 100%;
	}
	.road {
		display: grid;
		gap: 10px;
		padding: 14px;
	}
	.road-title {
		margin: 0;
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.road ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}
	.road li {
		display: grid;
		grid-template-columns: 36px minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		font-size: 0.875rem;
	}
	.road li .muted {
		font-size: 0.75rem;
	}
	.road-pic {
		position: relative;
		width: 36px;
		height: 36px;
		border-radius: 6px;
		overflow: hidden;
		background: var(--surface-2);
	}
	.road-pic img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.bracket-screen {
		position: fixed;
		inset: 0;
		z-index: 50;
		overflow-y: auto;
		/* Room for the save bar, which stays on top of this screen */
		padding: 20px 0 120px;
		background: var(--bg);
	}
	.bracket-screen .back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 12px;
		color: var(--ink-soft);
	}
	.bracket-screen h2 {
		margin: 0 0 14px;
		font-size: 1.75rem;
	}
	.screen-champion {
		display: grid;
		grid-template-columns: 36px minmax(0, 1fr);
		align-items: center;
		gap: 12px;
		margin-bottom: 16px;
		padding: 12px;
		border-radius: 12px;
		border: 2px solid var(--accent);
		background: var(--surface);
	}
	.champion-text {
		display: grid;
	}
	.champion-text .muted {
		font-size: 0.75rem;
	}
	.stage-head .link-button {
		white-space: nowrap;
	}
	.hint .link-button,
	.small .link-button {
		color: var(--ink-soft);
		text-decoration: underline;
	}
	@media (max-width: 900px) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
		}
		.side-panel,
		.whole {
			display: none;
		}
		.phone-only {
			display: inline-flex;
		}
	}
	/* Phones: the two cards stacked, with wide pictures, and one progress piece per match */
	@media (max-width: 560px) {
		.round-label .word {
			display: none;
		}
		.progress.segmented {
			mask: repeating-linear-gradient(
				to right,
				#000 0 calc(100% / var(--segs) - 4px),
				transparent calc(100% / var(--segs) - 4px) calc(100% / var(--segs))
			);
		}
		.versus {
			grid-template-columns: minmax(0, 1fr);
			gap: 8px;
			max-width: none;
			min-width: 0;
		}
		.pick-img {
			aspect-ratio: 16 / 9;
		}
		.pick-label {
			text-align: start;
			padding-inline: 4px;
		}
		.vs {
			justify-self: center;
		}
		.vs {
			font-size: 0.8125rem;
		}
		.pick-card {
			padding: 6px;
		}
		.pick-label {
			font-size: 0.9375rem;
		}
		.ask {
			font-size: 1.125rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pick-card,
		.progress span {
			transition: none;
		}
	}
	.trophy {
		color: var(--accent);
	}
	.trophy :global(svg) {
		width: 1em;
		height: 1em;
	}
</style>
