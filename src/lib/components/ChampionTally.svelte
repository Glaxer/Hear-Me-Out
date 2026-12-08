<script lang="ts">
	import ArrowLeft from "@lucide/svelte/icons/arrow-left";
	import Podium from "./Podium.svelte";
	import EveryoneBracket from "./EveryoneBracket.svelte";
	import { pushState } from "$app/navigation";
	import { page } from "$app/state";
	import { imageUrl } from "$lib/images";
	import { tooltip } from "$lib/tooltip";
	import PeekButton from "./PeekButton.svelte";
	import type { CloseMatch, ConsensusMatch } from "$lib/bracket";
	import type { TemplateItem } from "$lib/types";

	/**
	 * For bracket templates: who people crowned, everyone's bracket and the closest matches.
	 * Hidden until you've filled out the bracket yourself, like the tier list verdict, so it
	 * can't sway you.
	 */
	let {
		status,
		tally,
		total,
		items,
		templateId,
		templateTitle,
		loggedIn,
		everyone = null,
		closest = [],
		yourPick = null
	}: {
		status: "locked" | "ready";
		tally: { itemId: string; count: number }[];
		total: number;
		items: TemplateItem[];
		templateId: string;
		templateTitle: string;
		loggedIn: boolean;
		everyone?: { matches: ConsensusMatch[]; total: number } | null;
		closest?: CloseMatch[];
		yourPick?: string | null;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const rows = $derived(
		tally.flatMap((row) => {
			const item = byId.get(row.itemId);
			return item ? [{ item, count: row.count }] : [];
		})
	);
	const podium = $derived(rows.slice(0, 3));
	const rest = $derived(rows.slice(3));
	// One row of champions; the rest stay behind "+N" so a big bracket doesn't fill the page
	let cap = $state(10);
	let showAll = $state(false);
	$effect(() => {
		const phone = matchMedia("(max-width: 560px)");
		const update = () => (cap = phone.matches ? 5 : 10);
		update();
		phone.addEventListener("change", update);
		return () => phone.removeEventListener("change", update);
	});

	const final = $derived(everyone?.matches.at(-1) ?? null);
	const finalItem = $derived(final?.winner ? byId.get(final.winner) : null);
	const percent = (count: number, of: number) =>
		of ? `${Math.round((count / of) * 100)}%` : "";
	// Phones show everyone's bracket as its own screen; the back button closes it
	const everyoneOpen = $derived(!!page.state.everyoneBracket);
</script>

{#snippet pic(item: TemplateItem | undefined)}
	{@const src = imageUrl(item?.image_path ?? null)}
	<span class="pic"
		>{#if src}<img {src} alt="" />{:else}<span class="text">{item?.label}</span
			>{/if}</span
	>
{/snippet}

<section class="section" aria-labelledby="tally-heading">
	<div class="section-head">
		<h2 id="tally-heading">
			{status === "ready" ? "The verdict" : "Who wins?"}
		</h2>
		{#if status === "ready"}
			<span class="muted"
				>{total} {total === 1 ? "bracket" : "brackets"} filled out</span
			>
		{/if}
	</div>

	{#if status === "locked"}
		<div class="card locked">
			<p class="lock" aria-hidden="true">🔒</p>
			<h3>Who did everyone else pick?</h3>
			<p class="muted">
				{total
					? `${total} ${total === 1 ? "person has" : "people have"} filled it out. Fill out your own bracket to see their champions.`
					: "Nobody has filled it out yet. Be the first!"}
			</p>
			<a class="btn" href="/templates/{templateId}/rank"
				>{loggedIn ? "Fill out the bracket" : "Fill it out to see"}</a
			>
			{#if total}<PeekButton what="your picks" />{/if}
		</div>
	{:else if tally.length}
		<div class="verdict" class:with-side={!!everyone}>
			<div class="main">
				<div class="panel">
					<h3>Who wins?</h3>
					<Podium
						entries={podium.map((row) => ({
							item: row.item,
							caption: `${row.count} of ${total}`,
							tag: row.item.id === yourPick ? "Your pick" : undefined
						}))}
					/>
					{#if rest.length}
						<div class="also">
							<span class="also-label">Also crowned</span>
							<ul>
								{#each showAll ? rest : rest.slice(0, cap) as row (row.item.id)}
									{@const mine = row.item.id === yourPick}
									<li
										class:mine
										use:tooltip={`${row.item.label}: ${row.count} of ${total}${mine ? " (your pick)" : ""}`}
										aria-label="{row.item
											.label}: champion in {row.count} of {total}{mine
											? ', your pick'
											: ''}"
									>
										{@render pic(row.item)}
										<span class="count">{row.count}</span>
									</li>
								{/each}
								{#if !showAll && rest.length > cap}
									<li>
										<button
											class="more"
											type="button"
											onclick={() => (showAll = true)}
											aria-label="Show {rest.length - cap} more champions"
											>+{rest.length - cap}</button
										>
									</li>
								{/if}
							</ul>
						</div>
					{/if}
				</div>

				{#if everyone}
					<button
						type="button"
						class="btn btn-secondary see-everyone"
						onclick={() => pushState("", { everyoneBracket: true })}
						>See everyone’s bracket</button
					>
				{/if}

				{#if closest.length}
					<div class="panel closest">
						<h3>Closest matches</h3>
						<p class="muted sub">
							The first-round matches people split on the most.
						</p>
						<ul class="duels">
							{#each closest as m (m.a)}
								{@const votes = m.countA + m.countB}
								<li>
									<div class="duel">
										{#each [{ id: m.a, n: m.countA, other: m.countB }, { id: m.b, n: m.countB, other: m.countA }] as side, i (side.id)}
											{#if i === 1}<span class="vs" aria-hidden="true">VS</span
												>{/if}
											<div class="fighter" class:leads={side.n > side.other}>
												{@render pic(byId.get(side.id))}
												<strong>{byId.get(side.id)?.label}</strong>
												<span class="pct">{percent(side.n, votes)}</span>
											</div>
										{/each}
									</div>
									<span class="muted votes"
										>{m.countA} – {m.countB}
										{votes === 1 ? "bracket" : "brackets"}</span
									>
								</li>
							{/each}
						</ul>
					</div>
				{/if}
			</div>

			{#if everyone}
				<aside class="panel side" aria-labelledby="everyone-heading">
					<h3 id="everyone-heading">Everyone’s bracket</h3>
					<p class="muted sub">The most picked winner of each match.</p>
					<EveryoneBracket
						matches={everyone.matches}
						{items}
						total={everyone.total}
					/>
				</aside>
			{/if}
		</div>

		{#if everyone && everyoneOpen}
			<div
				class="everyone-screen"
				role="dialog"
				aria-modal="true"
				aria-labelledby="everyone-screen-heading"
			>
				<div class="container">
					<button
						type="button"
						class="back link-button"
						onclick={() => history.back()}
						><ArrowLeft size={16} /> {templateTitle}</button
					>
					<h2 id="everyone-screen-heading">Everyone’s bracket</h2>
					<p class="muted sub">
						The most picked winner of each match, from {total}
						{total === 1 ? "bracket" : "brackets"}.
					</p>
					{#if final && finalItem}
						<div class="champion">
							{@render pic(finalItem)}
							<span class="champion-text">
								<span class="muted">Everyone’s champion</span>
								<strong>{finalItem.label}</strong>
							</span>
							<span class="pct">{percent(final.count, everyone.total)}</span>
						</div>
					{/if}
					<EveryoneBracket
						matches={everyone.matches}
						{items}
						total={everyone.total}
					/>
				</div>
			</div>
		{/if}
	{:else}
		<p class="muted">No finished brackets yet.</p>
	{/if}
</section>

<style>
	.locked {
		display: grid;
		justify-items: center;
		gap: 8px;
		text-align: center;
		padding: 28px 16px;
	}
	.locked h3,
	.locked p {
		margin: 0;
	}
	.lock {
		font-size: 1.5rem;
	}
	.panel {
		display: grid;
		gap: 14px;
		padding: 18px 18px 0;
		border-radius: var(--radius);
		background: var(--surface);
		overflow: hidden;
	}
	.also {
		display: grid;
		gap: 8px;
		padding: 14px 0 18px;
		border-top: 1px solid var(--line);
	}
	.also-label {
		color: var(--ink-soft);
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.also ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.also li {
		position: relative;
	}
	.pic {
		position: relative;
		display: grid;
		place-items: center;
		overflow: hidden;
		background: var(--badge);
	}
	.pic img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.text {
		padding: 2px;
		font-weight: 700;
		text-align: center;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.also .pic {
		width: 44px;
		height: 44px;
		border-radius: 8px;
	}
	.also .text {
		font-size: 0.5625rem;
	}
	.also li.mine .pic {
		box-shadow: 0 0 0 2px var(--accent);
	}
	.count {
		position: absolute;
		right: -4px;
		bottom: -4px;
		display: grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		padding: 0 5px;
		border-radius: 999px;
		border: 2px solid var(--surface);
		background: var(--badge);
		font-size: 0.6875rem;
		font-weight: 800;
	}
	.more {
		min-width: 44px;
		height: 44px;
		padding: 0 8px;
		border-radius: 8px;
		border: 2px solid var(--surface-3);
		background: transparent;
		color: var(--ink);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 700;
		cursor: pointer;
	}
	.verdict,
	.main {
		display: grid;
		gap: 16px;
		align-items: start;
	}
	.panel h3,
	.everyone-screen h2 {
		margin: 0;
		font-family: var(--font-body);
		font-size: 1.0625rem;
		font-weight: 700;
		letter-spacing: 0;
	}
	.panel > h3 {
		margin-bottom: 4px;
	}
	.sub {
		margin: 2px 0 14px;
		font-size: 0.875rem;
	}
	.closest,
	.side {
		display: block;
		padding: 18px;
	}
	.side {
		display: none;
	}
	.see-everyone {
		width: 100%;
	}
	/* Desktop: everyone's bracket sits beside the verdict instead of behind a button */
	@media (min-width: 960px) {
		.verdict.with-side {
			grid-template-columns: minmax(0, 1fr) 340px;
		}
		.side {
			display: block;
		}
		/* Big brackets have many first-round matches: scroll them inside the panel */
		.side :global(.matches) {
			max-height: 560px;
			overflow-y: auto;
			overscroll-behavior: contain;
			padding: 2px 4px 2px 2px;
		}
		.see-everyone {
			display: none;
		}
	}
	.duels {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 10px;
	}
	.duels li {
		display: grid;
		gap: 10px;
		padding: 12px;
		border-radius: 12px;
		border: 2px solid var(--line);
		background: var(--surface-deep);
	}
	.duel {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		gap: 8px;
	}
	.vs {
		align-self: center;
		margin-top: -28px;
		color: var(--ink-faint);
		font-size: 0.75rem;
		font-weight: 800;
	}
	.fighter {
		display: grid;
		align-content: start;
		gap: 6px;
		min-width: 0;
	}
	.fighter .pic {
		width: 100%;
		aspect-ratio: 1;
		border-radius: 8px;
	}
	.fighter .text {
		font-size: 0.75rem;
	}
	.fighter.leads .pic {
		box-shadow: 0 3px 0 var(--accent);
	}
	.fighter strong {
		margin-top: 4px;
		font-size: 0.875rem;
		line-height: 1.2;
		overflow-wrap: break-word;
	}
	.pct {
		color: var(--ink-soft);
		font-family: var(--font-display);
		font-size: 1.5rem;
		font-weight: 800;
		line-height: 1;
	}
	.leads .pct {
		color: var(--accent);
	}
	.votes {
		font-size: 0.75rem;
	}
	.everyone-screen {
		position: fixed;
		inset: 0;
		z-index: 50;
		overflow-y: auto;
		padding: 20px 0 40px;
		background: var(--bg);
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 14px;
		color: var(--ink-soft);
	}
	.everyone-screen h2 {
		font-family: var(--font-display);
		font-size: 1.75rem;
		font-weight: 800;
	}
	.champion {
		display: grid;
		grid-template-columns: 44px minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px;
		margin-bottom: 16px;
		padding: 12px;
		border-radius: 12px;
		border: 2px solid var(--accent);
		background: var(--surface);
	}
	.champion .pic {
		width: 44px;
		height: 44px;
		border-radius: 8px;
	}
	.champion .text {
		font-size: 0.5625rem;
	}
	.champion-text {
		display: grid;
		min-width: 0;
	}
	.champion-text .muted {
		font-size: 0.75rem;
	}
	.champion .pct {
		color: var(--accent);
		font-size: 1rem;
	}
	@media (max-width: 760px) {
		.duels {
			grid-template-columns: 1fr;
		}
		.fighter .pic {
			max-width: 96px;
		}
	}
	@media (max-width: 560px) {
		.also .pic,
		.more {
			width: 40px;
			min-width: 40px;
			height: 40px;
		}
	}
</style>
