<script lang="ts">
	import { imageUrl } from "$lib/images";
	import type { TemplateItem } from "$lib/types";

	/** A finished blind ranking: the numbered list. */
	let {
		slots,
		items
	}: {
		/** The ranking, #1 first. */
		slots: (string | null)[];
		items: TemplateItem[];
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
</script>

{#snippet entry(item: TemplateItem | undefined)}
	{#if item?.image_path}
		<img class="thumb" src={imageUrl(item.image_path)} alt="" loading="lazy" />
	{/if}
	<span class="label">{item?.label ?? "—"}</span>
{/snippet}

<div class="blind-view">
	<ol class="top">
		{#each slots as id, i (i)}
			<li>
				<span class="rank" class:first={i === 0}>{i + 1}</span>
				{@render entry(id ? byId.get(id) : undefined)}
			</li>
		{/each}
	</ol>
</div>

<style>
	.blind-view {
		display: grid;
		gap: 24px;
		max-width: 720px;
	}
	.top {
		display: grid;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.top li {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 64px;
		padding: 6px 12px 6px 6px;
		border: 1px solid var(--line);
		border-radius: var(--radius-small);
		background: var(--surface);
	}
	.rank {
		flex: none;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-small);
		background: var(--surface-2);
		font-family: var(--font-display);
		font-size: 1.25rem;
		font-weight: 800;
	}
	.rank.first {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.thumb {
		flex: none;
		width: 52px;
		height: 52px;
		border-radius: 8px;
		object-fit: cover;
		background: var(--surface-2);
	}
	.label {
		min-width: 0;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
</style>
