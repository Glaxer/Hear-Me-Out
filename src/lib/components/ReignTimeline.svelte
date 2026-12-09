<script lang="ts">
	import KothPic from "./KothPic.svelte";
	import { reigns, type KothState } from "$lib/koth";
	import type { TemplateItem } from "$lib/types";

	/** Who held the crown in a run, and for how long: one row per king, oldest first. */
	let {
		run,
		items,
		itemHref = null
	}: {
		run: KothState;
		items: TemplateItem[];
		itemHref?: ((itemId: string) => string) | null;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const list = $derived(reigns(run));
	// Only marked when one reign is longer than all the others
	const longest = $derived.by(() => {
		const max = Math.max(0, ...list.map((r) => r.beat.length));
		return list.filter((r) => r.beat.length === max).length === 1 ? max : -1;
	});
	const name = (id: string) => byId.get(id)?.label ?? "?";
	const matches = (n: number) => `${n} ${n === 1 ? "match" : "matches"}`;
</script>

{#snippet pic(id: string, size: number)}
	{#if itemHref}<a
			class="pic-link"
			href={itemHref(id)}
			aria-label="{name(id)}: view full size"
			><KothPic item={byId.get(id)} {size} /></a
		>{:else}<KothPic item={byId.get(id)} {size} />{/if}
{/snippet}

<section class="card reigns" aria-labelledby="reigns-title">
	<h2 id="reigns-title">Reign timeline</h2>
	<p class="muted intro">Who held the crown, and for how long.</p>
	<ol>
		{#each list as reign, i (i)}
			{@const last = i === list.length - 1}
			<li class:last>
				<span class="dot" aria-hidden="true"></span>
				<span class="king-pic">{@render pic(reign.king, 44)}</span>
				<div class="text">
					<strong>{name(reign.king)}</strong>
					<span class="length" class:accent={last}>
						{#if reign.crownedIn === null && !reign.beat.length}
							Opened the hill
						{:else}
							{reign.crownedIn === null ? "Opened the hill · " : ""}King for {matches(
								reign.beat.length
							)}{reign.beat.length === longest && longest > 0
								? " · longest reign"
								: ""}
						{/if}
					</span>
					{#if reign.beat.length}
						<span class="beat">
							{#each reign.beat as b (b)}<span class="beat-pic" title={name(b)}
									>{@render pic(b, 24)}</span
								>{/each}
						</span>
					{/if}
					<span class="end muted">
						{#if reign.lostTo}
							{reign.crownedIn === null && !reign.beat.length
								? `Lost straight away to ${name(reign.lostTo.item)}`
								: `Dethroned by ${name(reign.lostTo.item)} in match ${reign.lostTo.match + 1}`}
						{:else}
							Still king at the end
						{/if}
					</span>
				</div>
			</li>
		{/each}
	</ol>
</section>

<style>
	.reigns {
		margin: 0;
		padding: 16px;
	}
	h2 {
		margin: 0;
		font-size: 1.125rem;
	}
	.intro {
		margin: 2px 0 12px;
		font-size: 0.875rem;
	}
	ol {
		display: grid;
		gap: 18px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		position: relative;
		display: grid;
		grid-template-columns: 12px 44px minmax(0, 1fr);
		gap: 12px;
		align-items: start;
	}
	/* The line down the left, from each dot to the next */
	li:not(.last)::before {
		content: "";
		position: absolute;
		left: 5px;
		top: 22px;
		bottom: -22px;
		width: 2px;
		background: var(--line);
	}
	.dot {
		width: 8px;
		height: 8px;
		margin: 16px 0 0 2px;
		border-radius: 50%;
		background: var(--ink-soft);
	}
	.last .dot {
		background: var(--accent);
	}
	.last .king-pic {
		border-radius: var(--radius-small);
		box-shadow: 0 0 0 2px var(--accent);
	}
	.king-pic,
	.pic-link {
		display: flex;
	}
	.text {
		display: grid;
		gap: 3px;
		min-width: 0;
	}
	.text strong {
		overflow-wrap: anywhere;
	}
	.length {
		color: var(--ink-soft);
		font-size: 0.875rem;
	}
	.length.accent {
		color: var(--accent);
		font-weight: 600;
	}
	.beat {
		display: flex;
		flex-wrap: wrap;
		gap: 3px;
		margin-top: 3px;
	}
	.beat-pic {
		display: flex;
	}
	.end {
		font-size: 0.75rem;
	}
</style>
