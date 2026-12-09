<script lang="ts">
	import Crown from "@lucide/svelte/icons/crown";
	import KothPic from "./KothPic.svelte";
	import { champion, reigns, type KothState } from "$lib/koth";
	import type { TemplateItem } from "$lib/types";

	/** The king of a finished run, as a card: crown, picture, name and how it got there. */
	let {
		run,
		items,
		label = "Your king of the hill",
		itemHref = null,
		onundo = null
	}: {
		run: KothState;
		items: TemplateItem[];
		label?: string;
		itemHref?: ((itemId: string) => string) | null;
		/** Shows "Undo last pick" (while playing). */
		onundo?: (() => void) | null;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const king = $derived(byId.get(champion(run) ?? ""));
	const last = $derived(reigns(run).at(-1));
	const story = $derived(
		!last
			? ""
			: last.crownedIn === null
				? "Opened the hill and never lost."
				: `Took the crown in match ${last.crownedIn + 1} and kept it.`
	);
</script>

<section class="card champion" aria-label={label}>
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
	{#if onundo}
		<p class="muted story">
			{story}
			<button type="button" class="link-button undo" onclick={onundo}
				>Undo last pick</button
			>
		</p>
	{/if}
</section>

<style>
	.champion {
		display: grid;
		justify-items: center;
		gap: 8px;
		margin: 0;
		padding: 24px 20px;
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
		width: min(100%, 220px);
		border-radius: var(--radius);
		box-shadow: 0 0 0 4px var(--accent);
		overflow: hidden;
	}
	h2 {
		margin: 6px 0 0;
		font-size: 1.75rem;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.story {
		font-size: 0.875rem;
	}
	.undo {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
