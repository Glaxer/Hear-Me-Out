<script lang="ts">
	import { imageUrl } from "$lib/images";
	import PeekButton from "./PeekButton.svelte";
	import Podium from "./Podium.svelte";
	import ExportImage from "./ExportImage.svelte";
	import { page } from "$app/state";
	import { blindDivisive, type BlindVerdictRow } from "$lib/blind";
	import type { ExportOptions } from "$lib/exportImage";
	import type { TemplateItem } from "$lib/types";

	/**
	 * For blind rankings: everyone's rankings combined. Hidden until
	 * you've done your own blind ranking, like the other verdicts, so it can't sway you (or spoil
	 * which items are coming).
	 */
	let {
		status,
		rows,
		total,
		minRankings,
		slots,
		items,
		templateId,
		templateTitle,
		loggedIn,
		yourSlots = null
	}: {
		status: "locked" | "waiting" | "ready";
		rows: BlindVerdictRow[];
		total: number;
		minRankings: number;
		slots: number;
		items: TemplateItem[];
		templateId: string;
		templateTitle: string;
		loggedIn: boolean;
		/** Your newest blind ranking, #1 first, to show where you put the podium items. */
		yourSlots?: (string | null)[] | null;
	} = $props();
	const yourSpot = (itemId: string) => {
		const i = yourSlots?.indexOf(itemId) ?? -1;
		return i >= 0 ? `You: #${i + 1}` : undefined;
	};

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const top = $derived(rows.filter((r) => r.placed > 0).slice(0, slots));
	const needed = $derived(Math.max(0, minRankings - total));
	const rankings = (n: number) =>
		`${n} blind ${n === 1 ? "ranking" : "rankings"}`;
	const spot = (n: number) => `#${n.toFixed(1).replace(/\.0$/, "")}`;

	const divisive = $derived(
		blindDivisive(rows, slots).flatMap((row) => {
			const item = byId.get(row.itemId);
			return item
				? [{ item, range: `Anywhere from #${row.best} to #${row.worst}` }]
				: [];
		})
	);
	/** "Share": the verdict as on the page (podium, then the rest), optionally with "Most divisive". */
	const exportOptions = $derived<ExportOptions>({
		title: `${templateTitle}: the verdict`,
		author: "",
		templateTitle,
		byline: `Based on ${rankings(total)}`,
		tiers: [],
		placements: {},
		items,
		link: `${page.url.host}/templates/${templateId}`,
		blindVerdict: {
			rows: top.flatMap((row) => {
				const item = byId.get(row.itemId);
				return item ? [{ item, spot: spot(row.averageSpot ?? 0) }] : [];
			})
		},
		divisive: divisive.map((d) => ({
			item: d.item,
			distribution: [],
			summary: d.range
		}))
	});
</script>

<section class="section" aria-labelledby="blind-verdict-heading">
	<div class="section-head">
		<h2 id="blind-verdict-heading">The verdict</h2>
		{#if status === "ready"}
			<div class="head-right">
				<span class="muted">Based on {rankings(total)}</span>
				<ExportImage
					options={exportOptions}
					shareUrl="{page.url.origin}/templates/{templateId}"
					optional={divisive.length
						? { key: "divisive", label: "Include “Most divisive”" }
						: null}
				/>
			</div>
		{/if}
	</div>

	{#if status === "locked"}
		<div class="card locked">
			<p class="lock" aria-hidden="true">🔒</p>
			<h3>How did everyone else rank it?</h3>
			<p class="muted">
				{total
					? `${rankings(total)} so far. Do your own first to see them. It stays hidden until then, so it can’t spoil the items.`
					: "Nobody has done it yet. Be the first!"}
			</p>
			<a class="btn" href="/templates/{templateId}/rank"
				>{loggedIn ? "Start blind ranking" : "Try it to see"}</a
			>
			{#if total}<PeekButton
					what="your picks, and it shows which items are coming"
				/>{/if}
		</div>
	{:else if status === "waiting"}
		<div class="card locked">
			<p class="lock" aria-hidden="true">⏳</p>
			<h3>Almost there</h3>
			<p class="muted">
				The verdict shows up after {rankings(minRankings)}. {needed} more to go: share
				the link to get more people in.
			</p>
		</div>
	{:else}
		<div class="verdict">
			<div class="podium-panel">
				<Podium
					entries={top.slice(0, 3).flatMap((row) => {
						const item = byId.get(row.itemId);
						return item
							? [
									{
										item,
										caption: `Avg. ${spot(row.averageSpot ?? 0)}`,
										tag: yourSpot(item.id)
									}
								]
							: [];
					})}
				/>
			</div>
			{#if top.length > 3}
				<ol class="rest" start="4">
					{#each top.slice(3) as row, i (row.itemId)}
						{@const item = byId.get(row.itemId)}
						{#if item}
							{@const src = imageUrl(item.image_path)}
							<li>
								<span class="pic">
									{#if src}<img {src} alt="" loading="lazy" />{:else}<span
											class="text">{item.label}</span
										>{/if}
									<span class="corner-badge number">{i + 4}</span>
								</span>
								<span class="who">
									<strong>{item.label}</strong>
									<span class="muted small"
										>Average spot {spot(row.averageSpot ?? 0)}</span
									>
								</span>
							</li>
						{/if}
					{/each}
				</ol>
			{/if}
			{#if divisive.length}
				<div class="divisive">
					<h3>🔥 Most divisive</h3>
					<p class="muted small">The ones people disagree on most.</p>
					<ul>
						{#each divisive as d (d.item.id)}
							{@const src = imageUrl(d.item.image_path)}
							<li>
								<span class="pic">
									{#if src}<img {src} alt="" loading="lazy" />{:else}<span
											class="text">{d.item.label}</span
										>{/if}
								</span>
								<span class="who">
									<strong>{d.item.label}</strong>
									<span class="muted small">{d.range}</span>
								</span>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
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
	.verdict {
		display: grid;
		gap: 16px;
	}
	.divisive {
		padding: 18px;
		border-radius: var(--radius);
		background: var(--surface);
	}
	.divisive h3 {
		margin: 0;
		font-family: var(--font-body);
		font-size: 1.0625rem;
		font-weight: 700;
		letter-spacing: 0;
	}
	.divisive > p {
		margin: 2px 0 14px;
	}
	.divisive ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 14px 24px;
	}
	.divisive li {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
	}
	.head-right {
		display: flex;
		align-items: center;
		gap: 12px;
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
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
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
	.who {
		display: grid;
		min-width: 0;
	}
	.who strong {
		overflow-wrap: anywhere;
	}
	.small {
		font-size: 0.8125rem;
	}
	@media (max-width: 760px) {
		.rest,
		.divisive ul {
			grid-template-columns: 1fr;
		}
	}
</style>
