<script lang="ts">
	import LogOut from "@lucide/svelte/icons/log-out";
	import Plus from "@lucide/svelte/icons/plus";
	import Settings from "@lucide/svelte/icons/settings";
	import Avatar from "$lib/components/Avatar.svelte";
	import ListCard from "$lib/components/ListCard.svelte";
	import { formatChip } from "$lib/formats";
	import { imageUrl } from "$lib/images";
	import { tooltip } from "$lib/tooltip";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const TEMPLATES_SHOWN = 3;
	let allTemplates = $state(false);

	const plural = (n: number, one: string, many: string) =>
		`${n} ${n === 1 ? one : many}`;
</script>

<svelte:head
	><title>{data.username ?? "My page"} · Hear Me Out</title></svelte:head
>

{#snippet templateRows(templates: typeof data.templates)}
	<ul class="compact">
		{#each templates as template (template.id)}
			{@const first = template.template_items?.[0]}
			{@const src = first ? imageUrl(first.image_path) : null}
			<li>
				<a href="/templates/{template.id}">
					<span class="thumb"
						>{#if src}<img {src} alt="" loading="lazy" />{/if}</span
					>
					<span class="compact-text">
						<strong>{template.title}</strong>
						<span
							>{formatChip(template.format) ?? "Tier list"} · {plural(
								template.list_count,
								"ranking",
								"rankings"
							)}{template.profiles?.username &&
							template.owner_id !== data.user?.id
								? ` · ${template.profiles.username}`
								: ""}</span
						>
					</span>
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

<div class="band band-top profile">
	<div class="profile-inner">
		<span class="av-big"
			><Avatar name={data.username} path={data.avatarPath} size={140} /></span
		>
		<span class="av-small"
			><Avatar name={data.username} path={data.avatarPath} size={96} /></span
		>
		<div class="profile-text">
			<span class="kicker">My page</span>
			<h1>{data.username ?? "My page"}</h1>
			<p class="muted">
				{plural(data.lists.length, "tier list", "tier lists")} · {plural(
					data.templates.length,
					"template",
					"templates"
				)} · {plural(data.favorites.length, "favorite", "favorites")}
			</p>
		</div>
		<div class="profile-actions">
			<a class="btn" href="/templates/new"
				><Plus size={18} strokeWidth={2.5} /> New template</a
			>
			<a
				class="round"
				href="/me/settings"
				aria-label="Settings"
				use:tooltip={"Settings"}><Settings size={19} /></a
			>
			<form method="POST" action="/logout">
				<button
					class="round"
					type="submit"
					aria-label="Log out"
					use:tooltip={"Log out"}><LogOut size={19} /></button
				>
			</form>
		</div>
	</div>
</div>

<div class="layout">
	<section aria-labelledby="lists-title">
		<div class="section-head">
			<h2 id="lists-title">My tier lists</h2>
			<a href={data.lists.length ? "/lists" : "/templates"}
				>{data.lists.length ? "See all" : "Find something to rank"}</a
			>
		</div>
		{#if data.lists.length}
			<div class="list-grid">
				{#each data.lists.slice(0, 8) as list (list.id)}
					<ListCard {list} />
				{/each}
			</div>
		{:else}
			<p class="empty">You haven’t ranked anything yet.</p>
		{/if}
	</section>

	<aside class="side">
		<section class="panel" aria-labelledby="templates-title">
			<div class="panel-head">
				<h2 id="templates-title">My templates</h2>
				{#if data.templates.length > TEMPLATES_SHOWN}<button
						type="button"
						class="link-button see-all"
						aria-expanded={allTemplates}
						onclick={() => (allTemplates = !allTemplates)}
						>{allTemplates ? "Show fewer" : "See all"}</button
					>{/if}
			</div>
			{#if data.templates.length}
				{@render templateRows(
					allTemplates
						? data.templates
						: data.templates.slice(0, TEMPLATES_SHOWN)
				)}
			{:else}
				<p class="muted small">No templates yet.</p>
			{/if}
		</section>
		<section class="panel" aria-labelledby="favorites-title">
			<div class="panel-head">
				<h2 id="favorites-title">Favorite templates</h2>
				{#if data.favorites.length}<a href="/templates?favorites=1">See all</a
					>{/if}
			</div>
			{#if data.favorites.length}
				{@render templateRows(data.favorites)}
			{:else}
				<p class="muted small">
					No favorites yet. Press the star on a template to keep it here.
				</p>
			{/if}
		</section>
	</aside>
</div>

<style>
	.profile {
		margin-bottom: 32px;
	}
	.profile-inner {
		display: flex;
		align-items: flex-end;
		gap: 24px;
		padding: 32px 0;
	}
	.av-small {
		display: none;
	}
	.profile-text {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 8px;
	}
	.kicker {
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.profile h1 {
		margin: 0;
		font-size: clamp(2rem, 6vw, 4rem);
		line-height: 1;
		overflow-wrap: anywhere;
	}
	.profile p {
		margin: 0;
		font-size: 0.875rem;
	}
	.profile-actions {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.profile-actions form {
		margin: 0;
	}
	.round {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		padding: 0;
		border: none;
		border-radius: 50%;
		background: var(--surface-2);
		color: #c9c9cf;
		cursor: pointer;
		transition:
			background-color 0.12s ease,
			color 0.12s ease;
	}
	.round:hover {
		background: var(--surface-3);
		color: var(--ink);
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 320px;
		gap: 24px;
		align-items: start;
	}
	.section-head h2 {
		font-size: 1.75rem;
	}
	.list-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}
	.side {
		display: grid;
		gap: 16px;
	}
	.panel {
		display: grid;
		gap: 12px;
		padding: 18px;
		border-radius: var(--radius);
		background: var(--surface);
	}
	.panel-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.panel-head h2 {
		margin: 0;
		font-family: var(--font-body);
		font-size: 1.0625rem;
		font-weight: 700;
		letter-spacing: 0;
	}
	.panel-head a,
	.panel-head .see-all {
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.small {
		margin: 0;
		font-size: 0.875rem;
	}
	.compact {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 4px;
	}
	.compact a {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 4px;
		margin: 0 -4px;
		border-radius: var(--radius-small);
		text-decoration: none;
		transition: background-color 0.12s ease;
	}
	.compact a:hover {
		background: var(--surface-2);
	}
	.thumb {
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 8px;
		overflow: hidden;
		background: var(--badge);
	}
	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.compact-text {
		display: grid;
		min-width: 0;
	}
	.compact-text strong {
		font-size: 0.9375rem;
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.compact-text span {
		color: var(--ink-soft);
		font-size: 0.8125rem;
	}
	@media (max-width: 760px) {
		.profile {
			margin-bottom: 24px;
		}
		.profile-inner {
			flex-direction: column;
			align-items: center;
			gap: 10px;
			padding: 24px 0;
			text-align: center;
		}
		.av-big {
			display: none;
		}
		.av-small {
			display: block;
		}
		.profile h1 {
			font-size: 2rem;
		}
		.layout {
			grid-template-columns: 1fr;
			gap: 16px;
		}
		.section-head h2 {
			font-size: 1.5rem;
		}
	}
</style>
