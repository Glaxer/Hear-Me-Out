<script lang="ts">
	import { enhance } from "$app/forms";
	import { showError } from "$lib/formErrors.svelte";
	import { formatChip } from "$lib/formats";
	import { imageUrl } from "$lib/images";
	import { toast } from "$lib/toast.svelte";
	import Star from "@lucide/svelte/icons/star";
	import type { Template } from "$lib/types";

	let {
		template,
		previewItems = [],
		favorite = false,
		canFavorite = false
	}: {
		template: Template;
		previewItems?: { label: string; image_path: string | null }[];
		/** In the viewer's favorites: the star is filled in. */
		favorite?: boolean;
		/** Logged in: the star is a button that adds or removes the favorite. */
		canFavorite?: boolean;
	} = $props();

	// Writable: flips straight away when pressed, and follows the page data afterwards
	let isFavorite = $derived(favorite);
	let saving = $state(false);
</script>

<!-- The star sits on top of the card, outside the link: a button can't go inside a link -->
<div class="card-wrap">
	{#if canFavorite}
		<form
			method="POST"
			action="/templates/{template.id}?/favorite"
			use:enhance={() => {
				const was = isFavorite;
				isFavorite = !was;
				saving = true;
				return async ({ result, update }) => {
					saving = false;
					if (result.type === "success") {
						toast(
							was
								? `“${template.title}” is no longer in your favorites.`
								: `“${template.title}” is in your favorites now.`,
							"success",
							5000,
							was ? "Removed from favorites" : "Added to favorites"
						);
						// Refresh the page's lists (e.g. the favorites section on My page)
						await update();
					} else {
						isFavorite = was;
						showError("Couldn’t update your favorites. Please try again.");
					}
				};
			}}
		>
			<button
				class="favorite"
				class:on={isFavorite}
				type="submit"
				disabled={saving}
				aria-pressed={isFavorite}
				aria-label={isFavorite
					? `Remove “${template.title}” from favorites`
					: `Add “${template.title}” to favorites`}
				title={isFavorite ? "Remove from favorites" : "Add to favorites"}
				><Star
					size={17}
					strokeWidth={2.25}
					fill={isFavorite ? "currentColor" : "none"}
				/></button
			>
		</form>
	{:else if favorite}
		<span
			class="favorite on"
			role="img"
			aria-label="In your favorites"
			title="In your favorites"
			><Star size={17} strokeWidth={2.25} fill="currentColor" /></span
		>
	{/if}
	<a class="template-card" href="/templates/{template.id}">
		<div class="cover" aria-hidden="true">
			{#each previewItems.slice(0, 4) as item, i (i)}
				{@const src = imageUrl(item.image_path)}
				<div class="cover-cell">
					{#if src}<img {src} alt="" loading="lazy" />{:else}<span
							>{item.label}</span
						>{/if}
				</div>
			{:else}
				<div class="cover-empty">
					{#each template.default_tiers.slice(0, 4) as tier (tier.id)}
						<span style:background={tier.color}></span>
					{/each}
				</div>
			{/each}
			{#if formatChip(template.format)}
				<span class="format">{formatChip(template.format)}</span>
			{/if}
		</div>
		<h3>{template.title}</h3>
		<p class="meta">{template.category}</p>
		<p class="meta">
			{template.list_count}
			{template.list_count === 1
				? "ranking"
				: "rankings"}{#if template.profiles?.username}
				· {template.profiles.username}{/if}
		</p>
	</a>
</div>

<style>
	.card-wrap {
		position: relative;
		display: grid;
	}
	.card-wrap form {
		margin: 0;
	}
	.template-card {
		display: grid;
		align-content: start;
		gap: 4px;
		padding: 10px 10px 14px;
		border-radius: var(--radius);
		background: var(--surface);
		text-decoration: none;
		transition: background-color 0.15s ease;
	}
	/* Hover only lightens the card (also while on the star): nothing moves */
	.card-wrap:hover .template-card {
		background: var(--surface-2);
	}
	.template-card:focus-visible {
		outline-offset: 3px;
	}
	.template-card h3 {
		margin: 8px 0 0;
		font-family: var(--font-body);
		font-size: 1rem;
		font-weight: 700;
		letter-spacing: 0;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	.meta {
		margin: 0;
		color: var(--ink-soft);
		font-size: 0.8125rem;
		line-height: 1.35;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* Square cover from the first four items, like an album cover */
	.cover {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-template-rows: 1fr 1fr;
		gap: 2px;
		aspect-ratio: 1;
		border-radius: var(--radius-small);
		overflow: hidden;
		background: var(--surface-2);
		box-shadow: 0 6px 16px -10px rgb(0 0 0 / 0.6);
	}
	/* One to three items: the first one fills the left half */
	.cover-cell:first-child:nth-last-child(2),
	.cover-cell:first-child:nth-last-child(3) {
		grid-row: span 2;
	}
	.cover-cell:only-child {
		grid-column: span 2;
		grid-row: span 2;
	}
	.cover-cell {
		position: relative;
		display: grid;
		place-items: center;
		padding: 6px;
		background: var(--surface-3);
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.2;
		text-align: center;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.cover-cell img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.cover-empty {
		grid-column: 1 / -1;
		grid-row: 1 / -1;
		display: grid;
		align-content: center;
		gap: 6px;
		padding: 16%;
	}
	.cover-empty span {
		height: 14px;
		border-radius: 4px;
	}
	.cover-empty span:nth-child(2) {
		width: 80%;
	}
	.cover-empty span:nth-child(3) {
		width: 60%;
	}
	.cover-empty span:nth-child(4) {
		width: 40%;
	}
	.format {
		position: absolute;
		left: 8px;
		bottom: 8px;
		padding: 3px 9px;
		border-radius: 999px;
		background: rgb(10 11 14 / 0.78);
		color: #f1f2f6;
		font-size: 0.75rem;
		font-weight: 650;
	}
	/* Small star on the corner of the pictures */
	/* Round star on the corner of the pictures */
	.favorite {
		position: absolute;
		top: 16px;
		right: 16px;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		padding: 0;
		border: none;
		border-radius: 50%;
		background: rgb(0 0 0 / 0.6);
		color: rgb(255 255 255 / 0.85);
		font: inherit;
		font-size: 1.0625rem;
		line-height: 1;
	}
	button.favorite {
		cursor: pointer;
		transition: background 0.12s ease;
	}
	button.favorite:hover {
		background: rgb(0 0 0 / 0.85);
	}
	button.favorite:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	.favorite.on {
		color: #f5c84c;
	}
</style>
