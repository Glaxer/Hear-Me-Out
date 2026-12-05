<script lang="ts">
	import Podium from "./Podium.svelte";
	import { imageUrl } from "$lib/images";
	import { tooltip } from "$lib/tooltip";
	import PeekButton from "./PeekButton.svelte";
	import type { TemplateItem } from "$lib/types";

	/**
	 * For bracket templates: how often each item was picked as the overall winner. Hidden until
	 * you've filled out the bracket yourself, like the tier list verdict, so it can't sway you.
	 */
	let {
		status,
		tally,
		total,
		items,
		templateId,
		loggedIn
	}: {
		status: "locked" | "ready";
		tally: { itemId: string; count: number }[];
		total: number;
		items: TemplateItem[];
		templateId: string;
		loggedIn: boolean;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const rows = $derived(
		tally.flatMap((row) => {
			const item = byId.get(row.itemId);
			return item ? [{ item, count: row.count }] : [];
		})
	);
	const podium = $derived(rows.slice(0, 3));
	const rest = $derived(rows.slice(3));
	// One row of champions; the rest stay behind "+N" so a big bracket doesn't fill the page
	let cap = $state(10);
	let showAll = $state(false);
	$effect(() => {
		const phone = matchMedia("(max-width: 560px)");
		const update = () => (cap = phone.matches ? 5 : 10);
		update();
		phone.addEventListener("change", update);
		return () => phone.removeEventListener("change", update);
	});
</script>

<section class="section" aria-labelledby="tally-heading">
	<div class="section-head">
		<h2 id="tally-heading">Who wins?</h2>
		{#if status === "ready"}
			<span class="muted"
				>{total} {total === 1 ? "bracket" : "brackets"} filled out</span
			>
		{/if}
	</div>

	{#if status === "locked"}
		<div class="card locked">
			<p class="lock" aria-hidden="true">🔒</p>
			<h3>Who did everyone else pick?</h3>
			<p class="muted">
				{total
					? `${total} ${total === 1 ? "person has" : "people have"} filled it out. Fill out your own bracket to see their champions.`
					: "Nobody has filled it out yet. Be the first!"}
			</p>
			<a class="btn" href="/templates/{templateId}/rank"
				>{loggedIn ? "Fill out the bracket" : "Fill it out to see"}</a
			>
			{#if total}<PeekButton what="your picks" />{/if}
		</div>
	{:else if tally.length}
		<div class="panel">
			<Podium
				entries={podium.map((row) => ({
					item: row.item,
					caption: `${row.count} of ${total}`
				}))}
			/>
			{#if rest.length}
				<div class="also">
					<span class="also-label">Also crowned</span>
					<ul>
						{#each showAll ? rest : rest.slice(0, cap) as row (row.item.id)}
							{@const src = imageUrl(row.item.image_path)}
							<li
								use:tooltip={`${row.item.label}: ${row.count} of ${total}`}
								aria-label="{row.item
									.label}: champion in {row.count} of {total}"
							>
								<span class="pic"
									>{#if src}<img {src} alt="" />{:else}<span class="text"
											>{row.item.label}</span
										>{/if}</span
								>
								<span class="count">{row.count}</span>
							</li>
						{/each}
						{#if !showAll && rest.length > cap}
							<li>
								<button
									class="more"
									type="button"
									onclick={() => (showAll = true)}
									aria-label="Show {rest.length - cap} more champions"
									>+{rest.length - cap}</button
								>
							</li>
						{/if}
					</ul>
				</div>
			{/if}
		</div>
	{:else}
		<p class="muted">No finished brackets yet.</p>
	{/if}
</section>

<style>
	.locked {
		display: grid;
		justify-items: center;
		gap: 8px;
		text-align: center;
		padding: 28px 16px;
	}
	.locked h3,
	.locked p {
		margin: 0;
	}
	.lock {
		font-size: 1.5rem;
	}
	.panel {
		display: grid;
		gap: 14px;
		padding: 18px 18px 0;
		border-radius: var(--radius);
		background: var(--surface);
		overflow: hidden;
	}
	.also {
		display: grid;
		gap: 8px;
		padding: 14px 0 18px;
		border-top: 1px solid var(--line);
	}
	.also-label {
		color: var(--ink-soft);
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.also ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.also li {
		position: relative;
	}
	.also .pic {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 8px;
		overflow: hidden;
		background: var(--badge);
	}
	.also .pic img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.also .text {
		padding: 2px;
		font-size: 0.5625rem;
		font-weight: 700;
		text-align: center;
		overflow: hidden;
	}
	.count {
		position: absolute;
		right: -4px;
		bottom: -4px;
		display: grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		padding: 0 5px;
		border-radius: 999px;
		border: 2px solid var(--surface);
		background: var(--badge);
		font-size: 0.6875rem;
		font-weight: 800;
	}
	.more {
		min-width: 44px;
		height: 44px;
		padding: 0 8px;
		border-radius: 8px;
		border: 2px solid var(--surface-3);
		background: transparent;
		color: var(--ink);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 700;
		cursor: pointer;
	}
	@media (max-width: 560px) {
		.also .pic,
		.more {
			width: 40px;
			min-width: 40px;
			height: 40px;
		}
	}
</style>
