<script lang="ts">
	import { enhance } from "$app/forms";
	import { untrack } from "svelte";
	import Crown from "@lucide/svelte/icons/crown";
	import KothEditor from "./KothEditor.svelte";
	import KothPic from "./KothPic.svelte";
	import KothView from "./KothView.svelte";
	import { isDone, kingAt, type KothState } from "$lib/koth";
	import { showError, toastFailure } from "$lib/formErrors.svelte";
	import type { TemplateItem } from "$lib/types";

	/**
	 * Changing a saved king of the hill run: pick the match to change, then play the run again
	 * from there. The order and every pick before that match stay. The title and who can see it
	 * live in the page header (form="…").
	 */
	let {
		items,
		run: saved,
		id
	}: {
		items: TemplateItem[];
		run: KothState;
		/** The form's id, for the header fields. */
		id: string;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	let run = $state.raw<KothState>(untrack(() => saved));
	let replayFrom = $state<number | null>(null);
	let selected = $state<number | null>(null);
	let submitting = $state(false);
	const complete = $derived(isDone(run));

	const rows = $derived(
		saved.winners.map((winner, i) => {
			const king = kingAt(saved, i);
			const challenger = saved.order[i + 1];
			return {
				king,
				challenger,
				winner,
				loser: winner === king ? challenger : king
			};
		})
	);
	const name = (itemId: string) => byId.get(itemId)?.label ?? "?";

	function replay(from: number) {
		run = { order: saved.order, winners: saved.winners.slice(0, from) };
		replayFrom = from;
		selected = null;
		window.scrollTo({ top: 0 });
	}

	function cancel() {
		run = saved;
		replayFrom = null;
	}
</script>

<form
	method="POST"
	{id}
	use:enhance={({ cancel: stop }) => {
		if (!complete) {
			showError("Pick a winner in every match first.");
			stop();
			return;
		}
		submitting = true;
		return async ({ result, update }) => {
			toastFailure(result);
			await update({ reset: false });
			submitting = false;
		};
	}}
>
	<input type="hidden" name="picks" value={JSON.stringify(run.winners)} />
	<input type="hidden" name="run_order" value={JSON.stringify(run.order)} />

	{#if replayFrom !== null}
		<p class="replay-note">
			Playing again from match {replayFrom + 1}.
			<button type="button" class="link-button" onclick={cancel}
				>Keep the old run</button
			>
		</p>
		<KothEditor
			{items}
			shuffled={false}
			initial={run}
			canStartOver={false}
			onchange={(s) => {
				if (s) run = s;
			}}
		/>
	{:else}
		<div class="layout">
			<section class="matches" aria-labelledby="matches-title">
				<h2 id="matches-title">Which match do you want to change?</h2>
				<p class="muted intro">
					Pick a match to play the run again from there. Everything before it
					stays.
				</p>
				<ol>
					{#each rows as row, i (i)}
						<li
							class:open={selected === i}
							class:after={selected !== null && i > selected}
						>
							<button
								type="button"
								class="match"
								aria-expanded={selected === i}
								onclick={() => (selected = selected === i ? null : i)}
							>
								<span class="num">{i + 1}</span>
								<span class="king"
									><span class="crown"
										><Crown size={12} aria-hidden="true" /></span
									><KothPic item={byId.get(row.king)} size={36} /></span
								>
								<span class="vs">vs</span>
								<KothPic item={byId.get(row.challenger)} size={36} />
								<span class="result">
									<strong>{name(row.winner)}</strong>
									<span class="muted">beat {name(row.loser)}</span>
								</span>
							</button>
							{#if selected === i}
								<div class="replay">
									<p>
										{i + 1 === rows.length
											? `Match ${i + 1} starts over.`
											: `Matches ${i + 1} to ${rows.length} start over.`}
										{i
											? `Your picks before match ${i + 1} stay.`
											: "The first king stays the same."}
									</p>
									<button type="button" class="btn" onclick={() => replay(i)}
										>Replay from match {i + 1}</button
									>
								</div>
							{/if}
						</li>
					{/each}
				</ol>
			</section>
			<div class="side">
				<KothView run={saved} {items} />
			</div>
		</div>
	{/if}

	<div class="save-bar">
		<p class="muted note">
			{#if replayFrom === null}
				Change the title or who can see it above, or pick a match to replay.
			{:else if !complete}
				Pick the rest of the matches to save.
			{:else}
				Done! Save to keep your new run.
			{/if}
		</p>
		<button class="btn" type="submit" disabled={submitting || !complete}>
			{submitting ? "Saving…" : "Save changes"}
		</button>
	</div>
</form>

<style>
	form {
		display: grid;
		gap: 16px;
	}
	.replay-note {
		margin: 0;
		font-size: 0.875rem;
	}
	.replay-note .link-button {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 380px;
		align-items: start;
		gap: 24px;
	}
	.side {
		position: sticky;
		top: 16px;
	}
	h2 {
		margin: 0;
		font-size: 1.375rem;
	}
	.intro {
		margin: 4px 0 16px;
		font-size: 0.9375rem;
	}
	ol {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		border: 2px solid var(--line);
		border-radius: var(--radius-small);
		background: var(--surface);
		transition:
			opacity 0.12s ease,
			border-color 0.12s ease,
			background 0.12s ease;
	}
	li:not(.open):has(.match:focus-visible) {
		border-color: var(--accent);
		background: var(--surface-2);
		opacity: 1;
	}
	/* Mouse only, so a tapped row on a phone doesn't stay lit */
	@media (hover: hover) {
		li:not(.open):has(.match:hover) {
			border-color: var(--accent);
			background: var(--surface-2);
			opacity: 1;
		}
	}
	.match:focus-visible {
		outline: none;
	}
	li.open {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 8%, var(--surface));
	}
	li.after {
		opacity: 0.45;
	}
	.match {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 8px 12px;
		border: none;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.num {
		width: 18px;
		color: var(--ink-soft);
		font-size: 0.8125rem;
		text-align: center;
	}
	.king {
		position: relative;
		display: flex;
	}
	.crown {
		position: absolute;
		top: -9px;
		left: 50%;
		translate: -50% 0;
		display: flex;
		color: var(--accent);
	}
	.vs {
		color: var(--ink-soft);
		font-size: 0.8125rem;
		font-weight: 700;
	}
	.result {
		display: grid;
		min-width: 0;
	}
	.result strong {
		font-size: 0.9375rem;
		overflow-wrap: anywhere;
	}
	.result .muted {
		font-size: 0.8125rem;
	}
	.replay {
		display: grid;
		gap: 10px;
		padding: 0 12px 12px;
	}
	.replay p {
		margin: 0;
		font-size: 0.875rem;
	}
	.save-bar {
		position: sticky;
		bottom: 0;
		z-index: 5;
		margin-inline: calc(50% - 50vw);
		padding: 12px calc(50vw - 50%);
		border-top: 1px solid var(--line);
		background: var(--surface-deep);
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 12px 16px;
		flex-wrap: wrap;
	}
	.note {
		margin: 0;
		font-size: 0.875rem;
		flex: 1 1 240px;
	}
	/* Wide screens: long runs scroll inside the list, next to the king */
	@media (min-width: 861px) {
		ol {
			max-height: calc(100svh - 260px);
			min-height: 240px;
			overflow-y: auto;
			padding: 10px 4px 2px 0;
		}
	}
	/* Phones: the king above the list, the page scrolls as one */
	@media (max-width: 860px) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
		}
		.side {
			position: static;
			order: -1;
		}
	}
</style>
