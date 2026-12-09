<script lang="ts">
	import Crown from "@lucide/svelte/icons/crown";
	import PeekButton from "./PeekButton.svelte";
	import Podium from "./Podium.svelte";
	import KothPic from "./KothPic.svelte";
	import ExportImage from "./ExportImage.svelte";
	import { page } from "$app/state";
	import { tooltip } from "$lib/tooltip";
	import type { HeadToHead, KothVerdictRow } from "$lib/koth";
	import type { ExportOptions, ShareExtra } from "$lib/exportImage";
	import type { TemplateItem } from "$lib/types";

	/**
	 * King of the hill: everyone's runs combined. Who ended up king most often, a leaderboard
	 * of every item, and the pairs that met most often. Hidden until you've played it yourself.
	 */
	let {
		status,
		rows,
		headToHead,
		total,
		minRankings,
		items,
		templateId,
		templateTitle,
		loggedIn,
		yourKing = null
	}: {
		status: "locked" | "waiting" | "ready";
		rows: KothVerdictRow[];
		headToHead: HeadToHead[];
		total: number;
		minRankings: number;
		items: TemplateItem[];
		templateId: string;
		templateTitle: string;
		loggedIn: boolean;
		/** The king of your newest run. */
		yourKing?: string | null;
	} = $props();

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const runs = (n: number) => `${n} ${n === 1 ? "run" : "runs"}`;
	const crowned = $derived(rows.filter((r) => r.crowned > 0));
	const podium = $derived(crowned.slice(0, 3));
	const also = $derived(crowned.slice(3));
	const needed = $derived(Math.max(0, minRankings - total));
	const best = $derived({
		crowned: Math.max(0, ...rows.map((r) => r.crowned)),
		reign: Math.max(0, ...rows.map((r) => r.reign)),
		knockouts: Math.max(0, ...rows.map((r) => r.knockouts))
	});
	const reign = (n: number) => n.toFixed(1);
	const percent = (n: number, of: number) =>
		`${Math.round((n / Math.max(1, of)) * 100)}%`;

	// Long templates: the leaderboard starts with the top 10
	const CAP = 10;
	let showAll = $state(false);
	const shown = $derived(showAll ? rows : rows.slice(0, CAP));

	/** "Share": the podium and leaderboard, optionally with head to head. */
	const podiumRows = $derived(
		podium.flatMap((row) => {
			const item = byId.get(row.itemId);
			return item
				? [{ item, spot: "", caption: `${row.crowned} of ${total}` }]
				: [];
		})
	);
	// The same table as the page's leaderboard (top 10, so the picture stays a sane size)
	const table = $derived({
		title: "Leaderboard",
		columns: ["Crowned", "Reign", "Knockouts"],
		rows: rows.slice(0, 10).flatMap((row) => {
			const item = byId.get(row.itemId);
			return item
				? [
						{
							item,
							values: [
								String(row.crowned),
								reign(row.reign),
								String(row.knockouts)
							],
							top: [
								row.crowned === best.crowned && best.crowned > 0,
								row.reign === best.reign && best.reign > 0,
								row.knockouts === best.knockouts && best.knockouts > 0
							]
						}
					]
				: [];
		})
	});
	const exportOptions = $derived<ExportOptions>({
		title: `${templateTitle}: the verdict`,
		author: "",
		templateTitle,
		byline: `Based on ${runs(total)}`,
		tiers: [],
		placements: {},
		items,
		link: `${page.url.host}/templates/${templateId}`,
		blindVerdict: {
			rows: podiumRows,
			table,
			extraTitle: "Head to head",
			extraIntro: "The pairs that met most often."
		},
		divisive: headToHead.flatMap((h) => {
			const item = byId.get(h.leader);
			const other = byId.get(h.other);
			return item && other
				? [
						{
							item,
							distribution: [],
							summary: `Beat ${other.label} in ${percent(h.leaderWins, h.meetings)} of ${h.meetings}`
						}
					]
				: [];
		})
	});
	const extras = $derived<ShareExtra[]>([
		{
			label: "Leaderboard",
			on: true,
			apply: (o, on) =>
				on || !o.blindVerdict
					? o
					: { ...o, blindVerdict: { ...o.blindVerdict, table: undefined } }
		},
		...(headToHead.length
			? [
					{
						label: "Head to head",
						on: false,
						apply: (o: ExportOptions, on: boolean) =>
							on ? o : { ...o, divisive: undefined }
					}
				]
			: [])
	]);
</script>

<section class="section" aria-labelledby="koth-verdict-heading">
	<div class="section-head">
		<h2 id="koth-verdict-heading">The verdict</h2>
		{#if status === "ready"}
			<div class="head-right">
				<span class="muted">{runs(total)}</span>
				<ExportImage
					options={exportOptions}
					shareUrl="{page.url.origin}/templates/{templateId}"
					{extras}
				/>
			</div>
		{/if}
	</div>

	{#if status === "locked"}
		<div class="card locked">
			<p class="lock" aria-hidden="true">🔒</p>
			<h3>Who did everyone crown?</h3>
			<p class="muted">
				{total
					? `${runs(total)} so far. Play it yourself first to see them, so they can’t sway you.`
					: "Nobody has played it yet. Be the first!"}
			</p>
			<a class="btn" href="/templates/{templateId}/rank"
				>{loggedIn ? "Play king of the hill" : "Try it to see"}</a
			>
			{#if total}<PeekButton what="your picks" />{/if}
		</div>
	{:else if status === "waiting"}
		<div class="card locked">
			<p class="lock" aria-hidden="true">⏳</p>
			<h3>Almost there</h3>
			<p class="muted">
				The verdict shows up after {runs(minRankings)}. {needed} more to go: share
				the link to get more people in.
			</p>
		</div>
	{:else}
		<div class="verdict">
			<div class="card crowned">
				<h3>Most crowned</h3>
				<p class="muted intro">Who ended up as king of the hill.</p>
				<div class="podium">
					<Podium
						entries={podium.flatMap((row) => {
							const item = byId.get(row.itemId);
							return item
								? [
										{
											item,
											caption: `${row.crowned} of ${total}`,
											tag: item.id === yourKing ? "Your king" : undefined
										}
									]
								: [];
						})}
					/>
				</div>
				{#if also.length}
					<div class="also">
						<span class="also-label">Also crowned</span>
						<ul>
							{#each also as row (row.itemId)}
								{@const item = byId.get(row.itemId)}
								{@const mine = row.itemId === yourKing}
								<li
									class:mine
									use:tooltip={`${item?.label}: king in ${row.crowned} of ${total}${mine ? " (your king)" : ""}`}
									aria-label="{item?.label}: king in {row.crowned} of {total}"
								>
									<KothPic {item} size={44} />
									<span class="count">{row.crowned}</span>
								</li>
							{/each}
						</ul>
					</div>
				{/if}
			</div>

			<div class="card board">
				<h3>Leaderboard</h3>
				<p class="muted intro">
					Crowned = runs won. Reign = wins in a row as king, on average.
					Knockouts = kings it dethroned.
				</p>
				<table>
					<thead>
						<tr>
							<th class="num" scope="col"
								><span class="visually-hidden">Place</span></th
							>
							<th scope="col"><span class="visually-hidden">Item</span></th>
							<th class="stat" scope="col"
								><span class="crowned-head"
									><Crown size={12} aria-hidden="true" /><span
										class="crowned-word">Crowned</span
									></span
								></th
							>
							<th class="stat" scope="col">Reign</th>
							<th class="stat" scope="col">Knockouts</th>
						</tr>
					</thead>
					<tbody>
						{#each shown as row, i (row.itemId)}
							{@const item = byId.get(row.itemId)}
							<tr>
								<td class="num">{i + 1}</td>
								<td>
									<span class="who"
										><KothPic {item} size={36} /><strong>{item?.label}</strong
										></span
									>
								</td>
								<td
									class="stat"
									class:top={row.crowned === best.crowned && best.crowned > 0}
									>{row.crowned}</td
								>
								<td
									class="stat"
									class:top={row.reign === best.reign && best.reign > 0}
									>{reign(row.reign)}</td
								>
								<td
									class="stat"
									class:top={row.knockouts === best.knockouts &&
										best.knockouts > 0}>{row.knockouts}</td
								>
							</tr>
						{/each}
					</tbody>
				</table>
				{#if rows.length > CAP}
					<button
						type="button"
						class="link-button muted show-all"
						onclick={() => (showAll = !showAll)}
						>{showAll ? "Show fewer" : `Show all ${rows.length}`}</button
					>
				{/if}
			</div>

			{#if headToHead.length}
				<div class="card h2h">
					<h3>Head to head</h3>
					<p class="muted intro">The pairs that met most often.</p>
					<ul>
						{#each headToHead as h (h.leader + h.other)}
							{@const leader = byId.get(h.leader)}
							{@const other = byId.get(h.other)}
							<li>
								<div class="pair">
									<span class="side"
										><KothPic item={leader} size={40} /><strong
											>{leader?.label}</strong
										></span
									>
									<span class="vs">vs</span>
									<span class="side right"
										><strong>{other?.label}</strong><KothPic
											item={other}
											size={40}
										/></span
									>
								</div>
								<span class="bar" aria-hidden="true"
									><span style:width={percent(h.leaderWins, h.meetings)}
									></span></span
								>
								<p class="numbers">
									<strong class="lead"
										>{percent(h.leaderWins, h.meetings)}</strong
									>
									<span class="muted">met {h.meetings} times</span>
									<strong
										>{100 -
											Math.round((h.leaderWins / h.meetings) * 100)}%</strong
									>
								</p>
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
	.head-right {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.verdict {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		align-items: start;
		gap: 16px;
	}
	.card {
		margin: 0;
		padding: 18px;
	}
	.card h3 {
		margin: 0;
		font-family: var(--font-body);
		font-size: 1.125rem;
		font-weight: 700;
		letter-spacing: 0;
	}
	.intro {
		margin: 4px 0 16px;
		font-size: 0.875rem;
	}
	.crowned {
		padding-bottom: 0;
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
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.also li {
		position: relative;
		display: flex;
	}
	.also li.mine {
		border-radius: var(--radius-small);
		box-shadow: 0 0 0 2px var(--accent);
	}
	.count {
		position: absolute;
		right: -6px;
		bottom: -6px;
		min-width: 20px;
		padding: 1px 5px;
		border: 2px solid var(--surface);
		border-radius: 999px;
		background: var(--badge);
		font-size: 0.6875rem;
		font-weight: 800;
		text-align: center;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.875rem;
	}
	th {
		padding: 0 6px 8px;
		border-bottom: 1px solid var(--line);
		color: var(--ink-soft);
		font-size: 0.75rem;
		font-weight: 600;
		text-align: left;
	}
	td {
		padding: 6px;
		border-bottom: 1px solid var(--line);
	}
	tr:last-child td {
		border-bottom: none;
	}
	.num {
		width: 1%;
		padding-left: 0;
		color: var(--ink-soft);
		font-size: 0.75rem;
	}
	.stat {
		width: 1%;
		white-space: nowrap;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.stat.top {
		color: var(--accent);
		font-weight: 700;
	}
	.crowned-head {
		display: inline-flex;
		align-items: center;
		gap: 3px;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}
	.who strong {
		min-width: 0;
		overflow-wrap: break-word;
		line-height: 1.2;
	}
	.show-all {
		margin-top: 8px;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.h2h {
		grid-column: 1 / -1;
	}
	.h2h ul {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.h2h li {
		display: grid;
		gap: 8px;
		padding: 12px;
		border: 2px solid var(--line);
		border-radius: var(--radius-small);
	}
	.pair {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 8px;
	}
	.side {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}
	.side.right {
		justify-content: flex-end;
		text-align: right;
	}
	.side strong {
		min-width: 0;
		font-size: 0.875rem;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}
	.vs {
		color: var(--ink-soft);
		font-size: 0.8125rem;
		font-weight: 700;
	}
	.bar {
		display: block;
		height: 6px;
		border-radius: 3px;
		background: var(--surface-3);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--accent);
	}
	.numbers {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		margin: 0;
		font-size: 0.8125rem;
	}
	.lead {
		color: var(--accent);
	}
	@media (max-width: 900px) {
		.verdict,
		.h2h ul {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	/* Phones: tighter columns so the names get the room */
	@media (max-width: 560px) {
		.card {
			padding: 16px 14px;
		}
		td,
		th {
			padding-inline: 4px;
		}
		.who {
			gap: 8px;
		}
		/* Narrow screens: the crown alone heads its column, so the names keep their room */
		th {
			font-size: 0.6875rem;
		}
		.crowned-word {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
		.crowned-head :global(svg) {
			width: 16px;
			height: 16px;
		}
		.who strong {
			font-size: 0.8125rem;
		}
	}
	@media (max-width: 360px) {
		.card {
			padding-inline: 10px;
		}
		td,
		th {
			padding-inline: 2px;
		}
	}
</style>
