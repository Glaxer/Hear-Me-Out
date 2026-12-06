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

	const meta = $derived(
		[
			formatChip(template.format) ?? "Tier list",
			`${template.list_count} ${template.format === "bracket" ? (template.list_count === 1 ? "bracket" : "brackets") : template.list_count === 1 ? "ranking" : "rankings"}`
		].join(" · ")
	);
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
					size={14}
					strokeWidth={2.5}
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
			><Star size={14} strokeWidth={2.5} fill="currentColor" /></span
		>
	{/if}
	<a class="template-card" href="/templates/{template.id}">
		<div class="strip" aria-hidden="true">
			{#each previewItems.slice(0, 4) as item, i (i)}
				{@const src = imageUrl(item.image_path)}
				<div class="cell">
					{#if src}<img {src} alt="" loading="lazy" />{:else}<span
							>{item.label}</span
						>{/if}
				</div>
			{:else}
				{#each template.default_tiers.slice(0, 4) as tier (tier.id)}
					<div class="cell tier" style:background={tier.color}></div>
				{/each}
			{/each}
		</div>
		<h3>{template.title}</h3>
		<p class="meta">
			{meta}{#if template.profiles?.username}<span class="author"
					>{" "}· {template.profiles.username}</span
				>{/if}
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
		gap: 2px;
		padding: 8px;
		border-radius: var(--radius);
		text-decoration: none;
		transition: background-color 0.15s ease;
	}
	/* Hover only shows a soft panel behind the card: nothing moves */
	.card-wrap:hover .template-card {
		background: var(--surface);
	}
	.template-card:focus-visible {
		outline-offset: 2px;
	}
	.template-card h3 {
		margin: 8px 2px 0;
		font-family: var(--font-body);
		font-size: 1rem;
		font-weight: 700;
		letter-spacing: 0;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	.meta {
		margin: 0 2px;
		color: var(--ink-soft);
		font-size: 0.8125rem;
		line-height: 1.35;
	}
	/* A strip of the first four pictures */
	.strip {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 3px;
		height: 96px;
		border-radius: var(--radius-small);
		overflow: hidden;
	}
	.cell {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		place-items: center stretch;
		padding: 4px;
		background: var(--badge);
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.2;
		text-align: center;
		overflow: hidden;
		/* Only split a word that can't fit, and then with a hyphen */
		overflow-wrap: break-word;
		hyphens: auto;
	}
	.cell img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	@media (max-width: 560px) {
		.strip {
			height: 72px;
		}
		.cell {
			padding: 2px;
			font-size: 0.625rem;
		}
	}
	/* Round star on the corner of the pictures, like the other corner badges */
	.favorite {
		position: absolute;
		top: 2px;
		right: 2px;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		padding: 0;
		border: 2px solid var(--bg);
		border-radius: 50%;
		background: var(--surface-3);
		color: var(--ink);
		font: inherit;
		line-height: 1;
	}
	button.favorite {
		cursor: pointer;
		transition:
			background-color 0.12s ease,
			opacity 0.12s ease;
	}
	button.favorite:hover {
		background: #4a4b52;
	}
	/* Not a favorite: the star only shows while the card is hovered or focused */
	button.favorite:not(.on) {
		opacity: 0;
	}
	.card-wrap:hover button.favorite,
	.card-wrap:focus-within button.favorite {
		opacity: 1;
	}
	@media (hover: none) {
		button.favorite:not(.on) {
			opacity: 1;
		}
	}
	button.favorite:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	.favorite.on {
		color: var(--star);
	}
</style>
