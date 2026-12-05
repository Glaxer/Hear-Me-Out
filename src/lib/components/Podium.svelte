<script lang="ts">
	import { imageUrl } from "$lib/images";
	import type { TemplateItem } from "$lib/types";

	/** The top three as a podium: second, first, third from left to right. */
	let {
		entries
	}: {
		entries: {
			item: TemplateItem;
			caption?: string;
			tag?: string;
			/** Makes the picture a link, e.g. to the full-size view. */
			href?: string;
		}[];
	} = $props();

	const STEPS = [1, 0.62, 0.42];
	const order = $derived(
		[1, 0, 2]
			.filter((i) => entries[i])
			.map((i) => ({ ...entries[i], place: i + 1, step: STEPS[i] }))
	);
</script>

<ol class="podium">
	{#each order as entry (entry.item.id)}
		{@const src = imageUrl(entry.item.image_path)}
		<li class:first={entry.place === 1} style:--step={entry.step}>
			{#if entry.tag}<span class="tag">{entry.tag}</span>{/if}
			<svelte:element
				this={entry.href ? "a" : "span"}
				href={entry.href}
				class="pic"
				aria-label={entry.href
					? `${entry.item.label}: view full size`
					: undefined}
			>
				{#if src}<img {src} alt="" />{:else}<span class="text"
						>{entry.item.label}</span
					>{/if}
			</svelte:element>
			<strong>{entry.item.label}</strong>
			{#if entry.caption}<span class="caption">{entry.caption}</span>{/if}
			<span class="step" aria-label="Number {entry.place}">{entry.place}</span>
		</li>
	{/each}
</ol>

<style>
	.podium {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		align-items: flex-end;
		gap: 8px;
	}
	li {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		text-align: center;
	}
	.pic {
		position: relative;
		display: grid;
		place-items: center;
		width: 128px;
		max-width: 100%;
		aspect-ratio: 1;
		border-radius: 12px;
		overflow: hidden;
		background: var(--badge);
	}
	.tag {
		padding: 2px 8px;
		border-radius: 6px;
		background: var(--badge);
		font-size: 0.75rem;
		font-weight: 700;
	}
	a.pic {
		color: inherit;
		text-decoration: none;
	}
	a.pic:hover {
		outline: 2px solid var(--surface-3);
		outline-offset: 2px;
	}
	.first .pic {
		box-shadow: 0 0 0 3px var(--accent);
	}
	.pic img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.text {
		padding: 6px;
		font-weight: 700;
		font-size: 0.875rem;
		overflow-wrap: anywhere;
	}
	strong {
		font-size: 0.9375rem;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}
	.caption {
		color: var(--ink-soft);
		font-size: 0.8125rem;
	}
	.step {
		display: flex;
		justify-content: center;
		width: 100%;
		height: calc(140px * var(--step));
		padding-top: 6px;
		border-radius: 10px 10px 0 0;
		background: var(--line);
		font-family: var(--font-display);
		font-weight: 800;
		font-size: 1.875rem;
		line-height: 1;
	}
	.first .step {
		background: var(--accent);
		color: var(--accent-ink);
	}
	@media (max-width: 560px) {
		.pic {
			width: 72px;
		}
		strong {
			font-size: 0.8125rem;
		}
		.step {
			height: calc(110px * var(--step));
			font-size: 1.5rem;
		}
	}
</style>
