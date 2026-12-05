<script lang="ts">
	import Podium from "./Podium.svelte";
	import { imageUrl } from "$lib/images";
	import type { TemplateItem } from "$lib/types";

	/** A finished blind ranking: the top three on a podium, the rest below. */
	let {
		slots,
		items,
		itemHref
	}: {
		/** The ranking, #1 first. */
		slots: (string | null)[];
		items: TemplateItem[];
		/** When given, each item links to its full-size view. */
		itemHref?: (itemId: string) => string;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const podium = $derived(
		slots.slice(0, 3).flatMap((id) => {
			const item = id ? byId.get(id) : undefined;
			return item
				? [{ item, href: itemHref ? itemHref(item.id) : undefined }]
				: [];
		})
	);
	// Only a full top three goes on the podium; otherwise everything is listed
	const onPodium = $derived(podium.length === 3 ? 3 : 0);
</script>

<div class="blind-view">
	{#if onPodium}
		<div class="podium-panel"><Podium entries={podium} /></div>
	{/if}
	{#if slots.length > onPodium}
		<ol class="rest" start={onPodium + 1}>
			{#each slots.slice(onPodium) as id, i (i)}
				{@const item = id ? byId.get(id) : undefined}
				{@const src = imageUrl(item?.image_path ?? null)}
				<li>
					<svelte:element
						this={item && itemHref ? "a" : "div"}
						href={item && itemHref ? itemHref(item.id) : undefined}
						class="entry"
						aria-label={item && itemHref
							? `${item.label}: view full size`
							: undefined}
					>
						<span class="pic">
							{#if src}<img {src} alt="" loading="lazy" />{:else if item}<span
									class="text">{item.label}</span
								>{/if}
							<span class="corner-badge number">{i + onPodium + 1}</span>
						</span>
						<strong>{item?.label ?? "—"}</strong>
					</svelte:element>
				</li>
			{/each}
		</ol>
	{/if}
</div>

<style>
	.blind-view {
		display: grid;
		gap: 16px;
	}
	.podium-panel {
		padding: 18px 18px 0;
		border-radius: var(--radius);
		background: var(--surface);
		overflow: hidden;
	}
	.rest {
		list-style: none;
		margin: 0;
		padding: 22px 18px 18px;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 18px 24px;
		border-radius: var(--radius);
		background: var(--surface);
	}
	.rest li {
		min-width: 0;
	}
	.entry {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
		color: inherit;
		text-decoration: none;
	}
	a.entry:hover strong {
		text-decoration: underline;
	}
	.pic {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 56px;
		height: 56px;
		border-radius: var(--radius-small);
		background: var(--badge);
	}
	/* Absolute, so tall pictures are cropped to the square instead of stretching it */
	.pic img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border-radius: var(--radius-small);
		object-fit: cover;
	}
	.pic .corner-badge {
		border-color: var(--surface);
	}
	.text {
		padding: 2px;
		font-size: 0.625rem;
		font-weight: 700;
		text-align: center;
		overflow: hidden;
	}
	.rest strong {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	@media (max-width: 760px) {
		.rest {
			grid-template-columns: 1fr;
		}
	}
</style>
