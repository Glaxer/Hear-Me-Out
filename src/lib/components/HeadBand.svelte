<script lang="ts">
	import type { Snippet } from "svelte";
	import ArrowLeft from "@lucide/svelte/icons/arrow-left";
	import Pencil from "@lucide/svelte/icons/pencil";

	type Back = {
		label: string;
		href?: string;
		onclick?: () => void;
		disabled?: boolean;
	};

	/**
	 * The header band shared by every ranking page: a cover from the first four pictures, a
	 * line with the back link and the format, then the page's own fields and its actions.
	 */
	let {
		cover,
		coverChip = null,
		back = null,
		kicker,
		compact = null,
		actions,
		children
	}: {
		cover: (string | null)[];
		coverChip?: string | null;
		back?: Back | null;
		kicker: string;
		/** Phones: shrink the header to one line with this title (e.g. while swiping). */
		compact?: string | null;
		actions?: Snippet;
		children: Snippet;
	} = $props();
	let expanded = $state(false);
	const slim = $derived(!!compact && !expanded);
</script>

{#if compact}
	<div class="band band-top compact-bar" class:shown={slim}>
		{#if back?.href}<a
				class="icon-link"
				href={back.href}
				aria-label={back.label}><ArrowLeft size={20} aria-hidden="true" /></a
			>{/if}
		<strong class="compact-title">{compact}</strong>
		<button
			type="button"
			class="icon-link pencil"
			aria-label="Edit the title and who can see it"
			onclick={() => (expanded = true)}
			><Pencil size={18} aria-hidden="true" /></button
		>
	</div>
{/if}
<header class="band band-top head-band" class:slim>
	<div class="cover" aria-hidden="true">
		{#each [0, 1, 2, 3] as i (i)}
			{@const src = cover[i]}
			<span class="cover-tile"
				>{#if src}<img {src} alt="" />{/if}</span
			>
		{/each}
		{#if coverChip}<span class="cover-chip">{coverChip}</span>{/if}
	</div>
	<!-- One line on phones: the format always shows in full, the back link gets "…" -->
	<p class="crumb">
		{#if back}<span class="back"
				>{#if back.href}<a href={back.href} title={back.label}>← {back.label}</a
					>{:else}<button
						type="button"
						class="link-button"
						title={back.label}
						onclick={back.onclick}
						disabled={back.disabled}>← {back.label}</button
					>{/if}</span
			>{/if}<span class="kicker"
			>{#if back}<span class="sep" aria-hidden="true">&nbsp;·&nbsp;</span
				>{/if}{kicker}</span
		>
	</p>
	<div class="main">{@render children()}</div>
	{#if actions || (compact && expanded)}<div class="actions">
			{#if actions}{@render actions()}{/if}
			{#if compact && expanded}<button
					type="button"
					class="btn btn-secondary btn-small collapse"
					onclick={() => (expanded = false)}>Done</button
				>{/if}
		</div>{/if}
</header>

<style>
	.head-band {
		display: grid;
		grid-template-columns: 120px minmax(0, 1fr) auto;
		grid-template-areas:
			"back kicker kicker"
			"cover main actions";
		column-gap: 24px;
		row-gap: 6px;
		margin-bottom: 24px;
		padding-block: 24px;
	}
	.cover {
		grid-area: cover;
		align-self: center;
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px;
		width: 120px;
		aspect-ratio: 1;
		border-radius: 14px;
		overflow: hidden;
	}
	.cover-tile {
		position: relative;
		background: var(--surface-2);
	}
	.cover-tile img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.cover-chip {
		position: absolute;
		left: 50%;
		bottom: 6px;
		translate: -50% 0;
		padding: 3px 8px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.7);
		font-size: 0.625rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.crumb {
		display: contents;
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.back {
		grid-area: back;
		min-width: 0;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.back a,
	.back button {
		display: block;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--ink);
		text-align: left;
		text-decoration: underline;
	}
	.kicker {
		grid-area: kicker;
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.sep {
		display: none;
	}
	.main {
		grid-area: main;
		display: grid;
		gap: 6px;
		min-width: 0;
	}
	.actions {
		grid-area: actions;
		align-self: end;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		flex-wrap: wrap;
		gap: 12px 16px;
	}

	/* Shared by the pages' own fields in .main */
	.main :global(.title-input) {
		width: 100%;
		min-height: 0;
		padding: 2px 0 6px;
		border: none;
		border-bottom: 2px dashed var(--surface-3);
		border-radius: 0;
		background: none;
		font-family: var(--font-display);
		font-size: clamp(1.75rem, 4.5vw, 2.75rem);
		font-weight: 800;
		line-height: 1.1;
	}
	.main :global(textarea.title-input) {
		resize: none;
		field-sizing: content;
	}
	.main :global(.title-input:focus) {
		outline: none;
		border-bottom-color: var(--accent);
	}
	.main :global(.title-input::placeholder) {
		color: var(--ink-faint);
	}
	.main :global(h1) {
		margin: 0;
		font-size: clamp(1.75rem, 4.5vw, 2.75rem);
		overflow-wrap: anywhere;
	}
	.main :global(.visibility) {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.main :global(.visibility label) {
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.main :global(.visibility select) {
		width: auto;
		min-height: 36px;
		font-size: 0.875rem;
	}
	.main :global(.lead) {
		margin: 0;
		color: var(--ink-soft);
	}

	.compact-bar,
	.collapse {
		display: none;
	}
	@media (max-width: 860px) {
		.compact-bar.shown {
			display: flex;
			align-items: center;
			gap: 12px;
			margin-bottom: 12px;
			padding-block: 8px;
			border-bottom: 1px solid var(--line);
		}
		.head-band.slim {
			display: none;
		}
		.compact-title {
			flex: 1;
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		.icon-link {
			display: grid;
			place-items: center;
			flex: none;
			width: 40px;
			height: 40px;
			padding: 0;
			border: none;
			border-radius: 50%;
			background: none;
			color: var(--ink);
			cursor: pointer;
		}
		.pencil {
			border: 2px solid var(--line);
		}
		.collapse {
			display: inline-flex;
		}
		.head-band {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas: "cover" "crumb" "main" "actions";
			row-gap: 10px;
			padding-block: 20px 24px;
		}
		.cover {
			grid-template-columns: repeat(4, minmax(0, 1fr));
			width: 100%;
			aspect-ratio: auto;
		}
		.cover-tile {
			aspect-ratio: 1;
		}
		.cover-chip {
			left: auto;
			right: 8px;
			bottom: 8px;
			translate: none;
			font-size: 0.6875rem;
		}
		.crumb {
			grid-area: crumb;
			display: flex;
			align-items: baseline;
			min-width: 0;
			margin: 0;
		}
		.back {
			flex: 0 1 auto;
		}
		.kicker {
			flex: none;
		}
		.sep {
			display: inline;
		}
	}
	@media (max-width: 560px) {
		.main :global(.visibility) {
			display: grid;
			gap: 6px;
		}
		.main :global(.visibility select) {
			width: 100%;
			min-height: 44px;
			font-size: 1rem;
		}
	}
</style>
