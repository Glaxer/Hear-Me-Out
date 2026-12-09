<script lang="ts">
	import { onMount, untrack } from "svelte";
	import Crown from "@lucide/svelte/icons/crown";
	import ChevronLeft from "@lucide/svelte/icons/chevron-left";
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import Undo2 from "@lucide/svelte/icons/undo-2";
	import ConfirmDialog from "./ConfirmDialog.svelte";
	import KothPic from "./KothPic.svelte";
	import KothView from "./KothView.svelte";
	import KothHotTakes from "./KothHotTakes.svelte";
	import ReignTimeline from "./ReignTimeline.svelte";
	import {
		beatenByKing,
		currentChallenger,
		currentKing,
		dealOrder,
		isDone,
		kothHotTakes,
		matchCount,
		MIN_MEETINGS,
		pick,
		SEGMENTED_MAX,
		startKoth,
		undo,
		type KothState,
		type PairStats
	} from "$lib/koth";
	import type { TemplateItem } from "$lib/types";

	/**
	 * Playing king of the hill: the king stays on the left, the challenger is a card you swipe
	 * (or drag with the mouse) right to crown it or left to pass. The buttons and the arrow keys
	 * do the same. Starts right away; a draft (`initial`) carries on where it was.
	 */
	let {
		items,
		shuffled,
		initial = null,
		stats = null,
		canStartOver = true,
		onchange
	}: {
		items: TemplateItem[];
		/** Deal the items in a random order (otherwise the template's own order). */
		shuffled: boolean;
		/** A run in progress (from a draft). */
		initial?: KothState | null;
		/** How other runs of this template went, for the hottest takes once it's done. */
		stats?: PairStats | null;
		/** Off when replaying a saved run: a new deal would change its order. */
		canStartOver?: boolean;
		/** Called after every move (e.g. to keep a draft); null after starting over. */
		onchange?: (state: KothState | null) => void;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const fresh = () =>
		startKoth(
			dealOrder(
				items.map((i) => i.id),
				shuffled
			)
		);
	// The editor owns the run after the first render
	let run = $state.raw<KothState>(untrack(() => initial ?? fresh()));

	const total = $derived(matchCount(run));
	const done = $derived(isDone(run));
	const king = $derived(byId.get(currentKing(run)));
	const challenger = $derived(byId.get(currentChallenger(run) ?? ""));
	const beaten = $derived(beatenByKing(run).map((id) => byId.get(id)));
	const segmented = $derived(total <= SEGMENTED_MAX);
	const takesReady = $derived(
		!!stats &&
			Object.values(stats).some(
				(c) => Object.values(c).reduce((n, x) => n + x, 0) >= MIN_MEETINGS
			)
	);
	const takes = $derived(
		done && stats && takesReady ? kothHotTakes(run, stats) : []
	);

	function update(next: KothState) {
		run = next;
		onchange?.(next);
	}

	/** A new deal; the draft is cleared until the first match is picked again. */
	function startOver() {
		run = fresh();
		onchange?.(null);
	}

	// Swiping: how far the card is dragged, and which way it's flying off after a choice
	const THRESHOLD = 110;
	let dx = $state(0);
	let dragging = $state(false);
	let leaving = $state<"left" | "right" | null>(null);
	let startX = 0;
	let startY = 0;
	let lastX = 0;
	let lastT = 0;
	let speed = 0;
	let reduceMotion = false;

	onMount(() => {
		reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
	});

	function choose(crown: boolean) {
		if (leaving || done) return;
		if (reduceMotion) {
			dx = 0;
			update(pick(run, crown));
			return;
		}
		leaving = crown ? "right" : "left";
		setTimeout(() => {
			update(pick(run, crown));
			leaving = null;
			dx = 0;
		}, 220);
	}

	function down(e: PointerEvent) {
		if (leaving || e.button !== 0) return;
		dragging = true;
		startX = lastX = e.clientX;
		startY = e.clientY;
		lastT = e.timeStamp;
		speed = 0;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!dragging) return;
		// A mostly vertical drag on a phone is scrolling, not swiping
		if (Math.abs(e.clientY - startY) > Math.abs(e.clientX - startX) + 10) {
			dragging = false;
			dx = 0;
			return;
		}
		dx = e.clientX - startX;
		const dt = e.timeStamp - lastT;
		if (dt > 0) speed = (e.clientX - lastX) / dt;
		lastX = e.clientX;
		lastT = e.timeStamp;
	}
	function up() {
		if (!dragging) return;
		dragging = false;
		// Far enough, or a quick flick
		if (
			Math.abs(dx) > THRESHOLD ||
			(Math.abs(speed) > 0.6 && Math.abs(dx) > 30)
		)
			choose(dx > 0);
		else dx = 0;
	}

	function onkey(e: KeyboardEvent) {
		const t = e.target as HTMLElement | null;
		if (t?.closest("input, textarea, select, [contenteditable], dialog"))
			return;
		if (e.key === "ArrowRight") {
			e.preventDefault();
			choose(true);
		} else if (e.key === "ArrowLeft") {
			e.preventDefault();
			choose(false);
		}
	}

	const shownX = $derived(
		leaving === "right" ? 640 : leaving === "left" ? -640 : dx
	);
	const kingStamp = $derived(
		leaving === "right" ? 1 : Math.min(1, Math.max(0, dx / 90))
	);
	const passStamp = $derived(
		leaving === "left" ? 1 : Math.min(1, Math.max(0, -dx / 90))
	);

	/** "Start over" asks first, in the site's own popup (the browser's confirm() freezes the page). */
	let startOverDialog = $state<ReturnType<typeof ConfirmDialog>>();
</script>

<svelte:window onkeydown={onkey} />

<ConfirmDialog
	bind:this={startOverDialog}
	title="Start over?"
	message="Your matches so far are cleared, and the items are dealt again."
	confirmLabel="Start over"
	cancelLabel="Keep going"
	danger
	onconfirm={startOver}
/>

<div class="koth">
	<div class="topline">
		<button
			type="button"
			class="link-button undo"
			onclick={() => update(undo(run))}
			disabled={!run.winners.length || !!leaving}
			><Undo2 size={16} aria-hidden="true" /><span>Undo</span></button
		>
		<p class="count" aria-live="polite">
			{#if done}
				<strong>All {total} matches picked</strong>
			{:else}
				<strong>Match {run.winners.length + 1}</strong>
				<span class="muted">of {total}</span>
			{/if}
		</p>
		{#if canStartOver}
			<button
				type="button"
				class="link-button muted start-over"
				onclick={() => startOverDialog?.open()}>Start over</button
			>{/if}
	</div>
	{#if segmented}
		<div class="segments" aria-hidden="true">
			{#each Array(total) as _, i (i)}<span class:on={i < run.winners.length}
				></span>{/each}
		</div>
	{:else}
		<div class="bar" aria-hidden="true">
			<span style:width="{(run.winners.length / Math.max(1, total)) * 100}%"
			></span>
		</div>
	{/if}

	{#if done}
		<div class="results">
			<div class="results-side">
				<KothView {run} {items} onundo={() => update(undo(run))} />
			</div>
			<div class="results-main">
				<ReignTimeline {run} {items} />
				{#if takesReady}<KothHotTakes status="ready" {takes} {items} />{/if}
			</div>
		</div>
	{:else}
		<div class="arena">
			<section
				class="king"
				class:dim={dx > 30 || leaving === "right"}
				aria-label="Your king"
			>
				<p class="king-label">
					<Crown size={14} aria-hidden="true" />Your king{beaten.length
						? ` · ${beaten.length} ${beaten.length === 1 ? "win" : "wins"}`
						: ""}
				</p>
				<div class="king-pic"><KothPic item={king} large /></div>
				<div class="king-text">
					<p class="king-label phone">
						<Crown size={14} aria-hidden="true" />Your king{beaten.length
							? ` · ${beaten.length} ${beaten.length === 1 ? "win" : "wins"}`
							: ""}
					</p>
					<strong class="king-name">{king?.label}</strong>
					<!-- Always there (empty at first), so the card keeps its height -->
					<p class="beaten" class:empty={!beaten.length}>
						<span class="muted">Has beaten</span>
						{#each beaten.slice(-6) as b (b?.id)}<span
								class="beaten-pic"
								title={b?.label}><KothPic item={b} size={28} /></span
							>{/each}
					</p>
				</div>
			</section>

			<span class="vs" aria-hidden="true">vs</span>

			<div class="challenger-col">
				<div class="deck">
					<span class="behind back2" aria-hidden="true"></span>
					<span class="behind back1" aria-hidden="true"></span>
					{#key challenger?.id}
						<div
							class="card challenger"
							class:dragging
							class:hot={dx > 30 || leaving === "right"}
							style:transform="translateX({shownX}px) rotate({shownX / 18}deg)"
							onpointerdown={down}
							onpointermove={move}
							onpointerup={up}
							onpointercancel={up}
							role="group"
							aria-label="Challenger: {challenger?.label}"
						>
							<KothPic item={challenger} large />
							<div class="challenger-foot">
								<strong>{challenger?.label}</strong>
								<span class="chip">Challenger</span>
							</div>
							<span class="stamp king-stamp" style:opacity={kingStamp}
								><Crown size={22} aria-hidden="true" />KING</span
							>
							<span class="stamp pass-stamp" style:opacity={passStamp}
								>PASS</span
							>
						</div>
					{/key}
				</div>
				<div class="choices">
					<button
						type="button"
						class="choice pass"
						class:on={leaving === "left"}
						onclick={() => choose(false)}
						><ChevronLeft size={18} aria-hidden="true" />Pass</button
					>
					<button
						type="button"
						class="choice crown-it"
						class:on={leaving === "right"}
						onclick={() => choose(true)}
						>King<ChevronRight size={18} aria-hidden="true" /></button
					>
				</div>
				<p class="muted hint">
					<span class="mouse"
						>Drag the card right to make it king, left to pass. Or press → and
						←.</span
					><span class="touch"
						>Swipe right to make the challenger king, left to pass.</span
					>
				</p>
			</div>
		</div>
	{/if}
</div>

<style>
	.koth {
		display: grid;
		gap: 12px;
		max-width: 1120px;
		/* A card flying off to the side mustn't widen the page */
		overflow-x: clip;
		overflow-y: visible;
	}
	.topline {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 12px;
	}
	.topline p {
		margin: 0;
	}
	.undo {
		justify-self: start;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.undo:disabled {
		opacity: 0.4;
		cursor: default;
		text-decoration: none;
	}
	.start-over {
		justify-self: end;
		font-size: 0.875rem;
	}
	.segments {
		display: flex;
		gap: 4px;
	}
	.segments span {
		flex: 1;
		height: 4px;
		border-radius: 2px;
		background: var(--surface-3);
	}
	.segments span.on,
	.bar span {
		background: var(--accent);
	}
	.bar {
		height: 4px;
		border-radius: 2px;
		background: var(--surface-3);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		transition: width 0.2s ease;
	}

	.arena {
		/* The card shrinks on short screens, so the buttons stay in view */
		--card-w: clamp(280px, calc(100svh - 590px), 440px);
		display: grid;
		grid-template-columns:
			minmax(0, calc(var(--card-w) * 0.82))
			auto minmax(0, var(--card-w));
		justify-content: center;
		align-items: center;
		gap: 24px;
		padding-top: 24px;
	}
	.king {
		display: grid;
		gap: 12px;
		padding: 20px;
		border: 2px solid var(--accent);
		border-radius: var(--radius);
		background: var(--surface);
		transition: opacity 0.2s ease;
	}
	.king.dim {
		opacity: 0.55;
	}
	.king-label {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 0;
		color: var(--accent);
		font-size: 0.875rem;
		font-weight: 700;
	}
	.king-label.phone {
		display: none;
	}
	.king-text {
		display: grid;
		gap: 6px;
		min-width: 0;
	}
	/* Names keep two lines' room and stop at two, so nothing around them moves between matches */
	.king-name,
	.challenger-foot strong {
		display: -webkit-box;
		overflow: hidden;
		overflow-wrap: anywhere;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
	}
	.king-name {
		min-height: calc(2 * 1.15em);
		font-family: var(--font-display);
		font-size: 1.5rem;
		line-height: 1.15;
	}
	.beaten {
		display: flex;
		align-items: center;
		gap: 4px;
		height: 28px;
		margin: 0;
		font-size: 0.8125rem;
	}
	.beaten.empty {
		visibility: hidden;
	}
	.beaten .muted {
		margin-right: 4px;
	}
	.beaten-pic {
		display: flex;
	}
	.vs {
		display: grid;
		place-items: center;
		width: 52px;
		height: 52px;
		border: 2px solid var(--line);
		border-radius: 50%;
		color: var(--ink-soft);
		font-weight: 800;
	}
	.challenger-col {
		display: grid;
		gap: 12px;
	}
	.deck {
		position: relative;
		margin-top: 16px;
	}
	.behind {
		position: absolute;
		inset: 0;
		border: 2px solid var(--line);
		border-radius: 18px;
	}
	.back1 {
		transform: translateY(-8px) scale(0.96);
		background: var(--surface-2);
	}
	.back2 {
		transform: translateY(-16px) scale(0.92);
		background: #26272d;
	}
	.challenger {
		position: relative;
		display: grid;
		gap: 8px;
		padding: 8px;
		border: 2px solid var(--line);
		border-radius: 18px;
		background: var(--surface);
		box-shadow: 0 14px 30px rgb(0 0 0 / 0.45);
		transform-origin: 50% 120%;
		touch-action: pan-y;
		cursor: grab;
		user-select: none;
		transition:
			transform 0.22s ease,
			border-color 0.12s ease;
		animation: deal 0.2s ease;
	}
	.challenger.dragging {
		cursor: grabbing;
		transition: border-color 0.12s ease;
	}
	.challenger.hot {
		border-color: var(--accent);
	}
	@keyframes deal {
		from {
			opacity: 0;
			scale: 0.96;
		}
	}
	.challenger-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 0 6px 4px;
	}
	.challenger-foot strong {
		min-height: calc(2 * 1.2em);
		font-size: 1.25rem;
		line-height: 1.2;
	}
	.challenger-foot .chip {
		flex: none;
	}
	.stamp {
		position: absolute;
		top: 22px;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 4px 12px;
		border: 3px solid;
		border-radius: 10px;
		background: rgb(23 24 28 / 0.6);
		font-family: var(--font-display);
		font-size: 1.5rem;
		font-weight: 800;
		pointer-events: none;
	}
	/* The stamp sits on the trailing side, away from the way the card moves */
	.king-stamp {
		left: 20px;
		rotate: -12deg;
		color: var(--accent);
	}
	.pass-stamp {
		right: 20px;
		rotate: 12deg;
		color: var(--ink-soft);
	}
	.choices {
		display: flex;
		gap: 8px;
	}
	.choice {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 52px;
		border: 2px solid var(--line);
		border-radius: 999px;
		background: transparent;
		color: var(--ink);
		font: inherit;
		font-size: 0.9375rem;
		font-weight: 700;
		cursor: pointer;
		transition:
			background 0.12s ease,
			color 0.12s ease;
	}
	.choice.crown-it {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 10%, transparent);
	}
	.choice:hover {
		background: var(--surface-2);
	}
	.choice.crown-it:hover {
		background: color-mix(in srgb, var(--accent) 20%, transparent);
	}
	.choice.crown-it.on {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.choice.pass.on {
		background: var(--surface-3);
	}
	.hint {
		margin: 0;
		font-size: 0.8125rem;
		text-align: center;
	}
	.touch {
		display: none;
	}
	@media (hover: none) {
		.mouse {
			display: none;
		}
		.touch {
			display: inline;
		}
	}

	.results {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 380px;
		grid-template-areas: "main side";
		align-items: start;
		gap: 16px;
		margin-top: 12px;
	}
	.results-main {
		grid-area: main;
		display: grid;
		gap: 16px;
	}
	.results-side {
		grid-area: side;
		position: sticky;
		top: 16px;
	}
	@media (max-width: 860px) {
		.results {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas: "side" "main";
		}
		.results-side {
			position: static;
		}
	}

	/* Phones: the king as a strip on top, the challenger card under it */
	@media (max-width: 720px) {
		.arena {
			grid-template-columns: minmax(0, 1fr);
			gap: 12px;
			padding-top: 4px;
		}
		.vs,
		.king > .king-label {
			display: none;
		}
		.king {
			grid-template-columns: 60px minmax(0, 1fr);
			align-items: center;
			gap: 12px;
			padding: 10px;
		}
		.king-label.phone {
			display: flex;
			font-size: 0.8125rem;
		}
		.king-name {
			display: block;
			min-height: 0;
			font-family: inherit;
			font-size: 1rem;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		.beaten {
			display: none;
		}
		.challenger-col {
			width: min(100%, clamp(220px, calc(100svh - 540px), 420px));
			justify-self: center;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.challenger,
		.challenger.dragging,
		.king,
		.bar span {
			transition: none;
			animation: none;
		}
	}
</style>
