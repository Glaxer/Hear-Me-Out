<script lang="ts">
	import KothPic from "./KothPic.svelte";
	import type { KothTake } from "$lib/koth";
	import type { TemplateItem } from "$lib/types";

	/**
	 * King of the hill's hottest takes: the matches in a run that other runs decided the other
	 * way most often, with how many agree.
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
	const percent = (n: number) => `${Math.round(n * 100)}%`;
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
{:else if status === "ready"}
	<div class="card hot">
		<h2>🔥 {title}</h2>
		{#if takes.length === 0}
			<p class="muted">
				No hot takes here. Every match went the way most people pick it.
			</p>
		{:else}
			<p class="muted">
				Where {isOwner ? "you disagree" : `${whose} disagrees`} most with everyone
				else.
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
								<strong>{winner?.label}</strong>
							</span>
							<span class="over">over</span>
							<span class="side right">
								<strong>{loser?.label}</strong>
								<span class="pic"><KothPic item={loser} size={40} /></span>
							</span>
						</div>
						<span class="bar" aria-hidden="true"
							><span style:width={percent(take.agree)}></span></span
						>
						<p class="numbers">
							<span
								><strong class="agree">{percent(take.agree)}</strong> agree with {isOwner
									? "you"
									: whose}</span
							>
							<span class="muted"
								>{100 - Math.round(take.agree * 100)}% disagree</span
							>
						</p>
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
	.bar {
		display: block;
		height: 6px;
		border-radius: 3px;
		background: var(--surface-3);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--accent);
	}
	.numbers {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		margin: 0;
		font-size: 0.8125rem;
	}
	.agree {
		color: var(--accent);
	}
</style>
