<script lang="ts">
	import { imageUrl } from "$lib/images";
	import { textOn } from "$lib/tiers";
	import type { TemplateItem, Tier } from "$lib/types";
	import type { HotTake } from "$lib/verdict";

	let {
		status,
		takes,
		items,
		whose,
		isOwner,
		rankHref,
		slim = false
	}: {
		status: "locked" | "not-enough" | "ready";
		takes: HotTake[] | null;
		items: TemplateItem[];
		/** Owner's username, for "Anna's hottest takes". */
		whose: string;
		isOwner: boolean;
		rankHref: string;
		/** The narrow column beside a big tier list: smaller rows, no explanations. */
		slim?: boolean;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const title = $derived(
		slim
			? "Hottest takes"
			: isOwner
				? "Your hottest takes"
				: `${whose}’s hottest takes`
	);
	const subject = $derived(isOwner ? "You" : whose);
</script>

{#snippet badge(tier: Tier)}
	<span
		class="badge"
		title={tier.label}
		style:background={tier.color}
		style:color={textOn(tier.color)}>{tier.label}</span
	>
{/snippet}

{#if status === "locked"}
	<div class="card hot locked-takes" class:slim>
		<h2>🔥 {title}</h2>
		<p class="muted">
			Make your own ranking of this template to see where {whose} disagrees with everyone
			else.
		</p>
		<a class="btn btn-small" href={rankHref}>Rank it</a>
	</div>
{:else if status === "ready" && takes && slim}
	<div class="card hot slim">
		<h2>🔥 {title}</h2>
		<ul class="slim-takes">
			{#each takes as take (take.itemId)}
				{@const item = byId.get(take.itemId)}
				{#if item}
					{@const src = imageUrl(item.image_path)}
					<li
						class="slim-take"
						title="{item.label}: ranked {take.diff > 0
							? 'higher'
							: 'lower'} than everyone else"
					>
						<span class="slim-head">
							<span class="pic small"
								>{#if src}<img {src} alt="" loading="lazy" />{:else}<span
										class="text">{item.label}</span
									>{/if}</span
							>
							<strong>{item.label}</strong>
						</span>
						<span class="slim-tiers">
							<span class="who">{subject}</span>
							{@render badge(take.mine)}
							<span class="who">vs</span>
							{@render badge(take.others)}
						</span>
					</li>
				{/if}
			{/each}
		</ul>
	</div>
{:else if status === "ready" && takes}
	<div class="card hot">
		<h2>🔥 {title}</h2>
		{#if takes.length === 0}
			<p class="muted">
				No hot takes here. This ranking pretty much agrees with everyone else.
			</p>
		{:else}
			<p class="muted">
				Where {isOwner ? "you disagree" : `${whose} disagrees`} most with everyone
				else.
			</p>
			<ul class="takes">
				{#each takes as take (take.itemId)}
					{@const item = byId.get(take.itemId)}
					{@const higher = take.diff > 0}
					{#if item}
						{@const src = imageUrl(item.image_path)}
						<li class="take">
							<span class="pic"
								>{#if src}<img {src} alt="" loading="lazy" />{:else}<span
										class="text">{item.label}</span
									>{/if}</span
							>
							<span class="what">
								<strong>{item.label}</strong>
								<span class="muted"
									>Ranked {higher ? "higher" : "lower"} than everyone else</span
								>
							</span>
							<span class="tiers">
								<span class="tier-col">
									{@render badge(take.mine)}
									<span class="who">{subject}</span>
								</span>
								<span class="tier-col">
									{@render badge(take.others)}
									<span class="who">Others</span>
								</span>
							</span>
						</li>
					{/if}
				{/each}
			</ul>
		{/if}
	</div>
{/if}

<style>
	.hot {
		margin: 0;
		padding: 14px 16px;
	}
	.hot h2 {
		margin: 0 0 2px;
		font-size: 1.125rem;
	}
	.hot > p {
		margin: 0 0 12px;
		font-size: 0.875rem;
	}
	.locked-takes > p {
		margin-bottom: 12px;
	}
	/* One row per take: picture, what happened, and the two tiers side by side */
	.takes {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 12px;
	}
	.take {
		display: grid;
		grid-template-columns: 40px minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px;
	}
	.pic {
		position: relative;
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 8px;
		overflow: hidden;
		background: var(--badge);
	}
	.pic img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.text {
		padding: 2px;
		font-size: 0.5rem;
		font-weight: 700;
		text-align: center;
		overflow: hidden;
	}
	.what {
		display: grid;
		min-width: 0;
	}
	.what strong {
		font-size: 0.9375rem;
		overflow-wrap: anywhere;
	}
	.what .muted {
		font-size: 0.75rem;
		line-height: 1.3;
	}
	.tiers {
		display: flex;
		gap: 8px;
	}
	.tier-col {
		display: grid;
		justify-items: center;
		gap: 2px;
		min-width: 40px;
	}
	.badge {
		display: block;
		min-width: 24px;
		height: 24px;
		box-sizing: border-box;
		padding: 0 5px;
		line-height: 24px;
		text-align: center;
		border-radius: 6px;
		font-size: 0.75rem;
		font-weight: 800;
		max-width: 64px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.slim {
		padding: 12px;
	}
	.slim h2 {
		margin-bottom: 10px;
		font-size: 0.9375rem;
	}
	.slim.locked-takes > p {
		font-size: 0.8125rem;
	}
	.slim-takes {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	.slim-take {
		display: grid;
		gap: 6px;
		padding: 10px;
		border-radius: 10px;
		background: var(--bg);
	}
	.slim-head {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}
	.slim-head strong {
		min-width: 0;
		font-size: 0.8125rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pic.small {
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: 6px;
	}
	.slim-tiers {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px 5px;
	}
	/* The whole tier name fits whenever there's room; very long ones end in "…" */
	.slim-tiers .badge {
		max-width: 100%;
		height: 20px;
		line-height: 20px;
		font-size: 0.6875rem;
	}
	.who {
		max-width: 64px;
		color: var(--ink-soft);
		font-size: 0.6875rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
