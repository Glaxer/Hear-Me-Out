<script lang="ts">
	import Crown from "@lucide/svelte/icons/crown";
	import KothPic from "./KothPic.svelte";
	import { beatenByKing, champion, type KothState } from "$lib/koth";
	import type { TemplateItem } from "$lib/types";

	/** A finished king of the hill run: the king, and the challengers it beat to stay on top. */
	let {
		run,
		items,
		label = "Your king of the hill",
		itemHref = null
	}: {
		run: KothState;
		items: TemplateItem[];
		label?: string;
		itemHref?: ((itemId: string) => string) | null;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const king = $derived(byId.get(champion(run) ?? ""));
	const beaten = $derived(beatenByKing(run).map((id) => byId.get(id)));
</script>

<section class="champion" aria-label={label}>
	<span class="crown"><Crown size={30} aria-hidden="true" /></span>
	<p class="muted">{label}</p>
	{#if king && itemHref}
		<a
			class="champion-pic"
			href={itemHref(king.id)}
			aria-label="{king.label}: view full size"><KothPic item={king} large /></a
		>
	{:else}
		<div class="champion-pic"><KothPic item={king} large /></div>
	{/if}
	<h2>{king?.label ?? "—"}</h2>
	{#if beaten.length}
		<p class="muted beat-line">
			Beat {beaten.length}
			{beaten.length === 1 ? "challenger" : "challengers"} in a row to win
		</p>
		<ul class="beaten">
			{#each beaten as b (b?.id)}
				<li title={b?.label}>
					{#if b && itemHref}<a href={itemHref(b.id)} aria-label={b.label}
							><KothPic item={b} size={40} /></a
						>{:else}<KothPic item={b} size={40} />{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.champion {
		display: grid;
		justify-items: center;
		gap: 8px;
		width: min(100%, 420px);
		padding: 24px 20px;
		border-radius: var(--radius);
		background: var(--surface);
		text-align: center;
	}
	.champion p {
		margin: 0;
	}
	.crown {
		display: flex;
		color: var(--accent);
	}
	.champion-pic {
		display: block;
		width: min(100%, 260px);
		border-radius: var(--radius);
		box-shadow: 0 0 0 4px var(--accent);
		overflow: hidden;
	}
	h2 {
		margin: 6px 0 0;
		font-size: 1.75rem;
		line-height: 1.1;
	}
	.beat-line {
		font-size: 0.875rem;
	}
	.beaten {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.beaten a {
		display: flex;
	}
</style>
