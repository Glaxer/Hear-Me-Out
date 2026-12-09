<script lang="ts">
	import KothPic from "./KothPic.svelte";
	import { MIN_OTHER_RUNS, type KothTake } from "$lib/koth";
	import type { TemplateItem } from "$lib/types";

	/**
	 * King of the hill's hottest takes: the matches in a run where the item picked ranks well
	 * below the one dropped, going by everyone else's leaderboard.
	 */
	let {
		status,
		takes,
		items,
		whose = "",
		isOwner = true,
		rankHref = null
	}: {
		/** locked: the viewer hasn't played this template yet; not-enough: too few other runs. */
		status: "locked" | "not-enough" | "ready";
		takes: KothTake[];
		items: TemplateItem[];
		/** The run owner's username, for "Anna's hottest takes". */
		whose?: string;
		isOwner?: boolean;
		rankHref?: string | null;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const title = $derived(
		isOwner ? "Your hottest takes" : `${whose}’s hottest takes`
	);
</script>

{#if status === "locked"}
	<div class="card hot">
		<h2>🔥 {title}</h2>
		<p class="muted">
			Play this king of the hill yourself to see where {whose} disagrees with everyone
			else.
		</p>
		{#if rankHref}<a class="btn btn-small" href={rankHref}>Play it</a>{/if}
	</div>
{:else if status === "not-enough"}
	<div class="card hot">
		<h2>🔥 {title}</h2>
		<p class="muted">
			Not enough runs to compare with yet. Hot takes show up once {MIN_OTHER_RUNS}
			other people have played it.
		</p>
	</div>
{:else}
	<div class="card hot">
		<h2>🔥 {title}</h2>
		{#if takes.length === 0}
			<p class="muted">
				No hot takes here. Every match went the way everyone’s leaderboard has
				it.
			</p>
		{:else}
			<p class="muted">
				Where {isOwner ? "you went" : `${whose} went`} most against everyone’s leaderboard.
			</p>
			<ul class="takes">
				{#each takes as take (take.winner + take.loser)}
					{@const winner = byId.get(take.winner)}
					{@const loser = byId.get(take.loser)}
					<li class="take">
						<div class="pair">
							<span class="side">
								<span class="pic picked"
									><KothPic item={winner} size={40} /></span
								>
								<span class="text"
									><strong>{winner?.label}</strong><span class="rank"
										>#{take.winnerRank} overall</span
									></span
								>
							</span>
							<span class="over">over</span>
							<span class="side right">
								<span class="text"
									><strong>{loser?.label}</strong><span class="rank top"
										>#{take.loserRank} overall</span
									></span
								>
								<span class="pic"><KothPic item={loser} size={40} /></span>
							</span>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}

<style>
	.hot {
		margin: 0;
		padding: 16px;
	}
	h2 {
		margin: 0 0 2px;
		font-size: 1.125rem;
	}
	.hot > p {
		margin: 0 0 12px;
		font-size: 0.875rem;
	}
	.takes {
		display: grid;
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.take {
		display: grid;
		gap: 8px;
		padding: 12px;
		border: 2px solid var(--line);
		border-radius: var(--radius-small);
	}
	.pair {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 10px;
	}
	.side {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}
	.side.right {
		justify-content: flex-end;
		text-align: right;
	}
	.side strong {
		min-width: 0;
		font-size: 0.875rem;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}
	.pic {
		display: flex;
		flex: none;
		border-radius: var(--radius-small);
	}
	.pic.picked {
		box-shadow: 0 0 0 2px var(--accent);
	}
	.over {
		color: var(--ink-soft);
		font-size: 0.6875rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.text {
		display: grid;
		gap: 2px;
		min-width: 0;
	}
	.rank {
		color: var(--ink-soft);
		font-size: 0.75rem;
	}
	.rank.top {
		color: var(--accent);
		font-weight: 600;
	}
</style>
