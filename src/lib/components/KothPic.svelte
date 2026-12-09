<script lang="ts">
	import { imageUrl } from "$lib/images";
	import type { TemplateItem } from "$lib/types";

	/** An item's picture in a square, or its name on a coloured tile when it has no picture. */
	let {
		item,
		size = null,
		large = false
	}: {
		item: TemplateItem | undefined;
		/** Fixed size in px; otherwise it fills the width it's given. */
		size?: number | null;
		/** Use the full-size picture (big cards). */
		large?: boolean;
	} = $props();

	const TILES = [
		"#3b5bcc",
		"#c94a3d",
		"#2f9e8f",
		"#8a4fc9",
		"#c98a2b",
		"#4f8a3d"
	];
	const tile = $derived(
		TILES[
			[...(item?.id ?? "")].reduce((n, c) => n + c.charCodeAt(0), 0) %
				TILES.length
		]
	);
	const src = $derived(
		item?.image_path
			? imageUrl(
					large ? (item.full_image_path ?? item.image_path) : item.image_path
				)
			: null
	);
</script>

<span
	class="pic"
	class:small={!!size && size < 72}
	style:width={size ? `${size}px` : null}
	style:background={src ? null : tile}
>
	{#if src}<img {src} alt="" draggable="false" />{:else}<span class="name"
			>{item?.label}</span
		>{/if}
</span>

<style>
	.pic {
		display: grid;
		place-items: center;
		flex: none;
		width: 100%;
		aspect-ratio: 1;
		border-radius: var(--radius-small);
		background: var(--surface-2);
		overflow: hidden;
	}
	.pic img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		user-select: none;
		-webkit-user-drag: none;
	}
	.name {
		display: -webkit-box;
		padding: 12px;
		color: #fff;
		font-family: var(--font-display);
		font-size: clamp(1.125rem, 4vw, 1.75rem);
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
		overflow: hidden;
		overflow-wrap: anywhere;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		-webkit-box-orient: vertical;
	}
	.small .name {
		padding: 3px;
		font-family: inherit;
		font-size: 0.625rem;
		font-weight: 700;
		-webkit-line-clamp: 3;
		line-clamp: 3;
	}
</style>
