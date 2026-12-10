<script lang="ts">
	import { imageUrl } from "$lib/images";
	import { formatLabel } from "$lib/formats";
	import { reportFilter } from "$lib/adminReportFilter.svelte";
	import { reasonLabel, reportStatus, type AdminReport } from "$lib/reports";
	import type { TemplateFormat } from "$lib/types";

	let {
		reports,
		selected = null
	}: { reports: AdminReport[]; selected?: string | null } = $props();

	const count = (show: string) =>
		reports.filter((r) =>
			show === "open"
				? r.open > 0
				: show === "hidden"
					? !!r.hidden_at
					: r.open === 0
		).length;
	const FILTERS = [
		{ value: "open", label: "Needs a look" },
		{ value: "hidden", label: "Hidden" },
		{ value: "handled", label: "Handled" }
	] as const;
	const shown = $derived(
		reports.filter((r) =>
			reportFilter.show === "open"
				? r.open > 0
				: reportFilter.show === "hidden"
					? !!r.hidden_at
					: r.open === 0
		)
	);
	const what = (r: AdminReport) =>
		r.kind === "template"
			? `${formatLabel(r.format as TemplateFormat)} template`
			: `${formatLabel(r.format as TemplateFormat)} ranking`;
</script>

<div class="filters" role="group" aria-label="Show">
	{#each FILTERS as f (f.value)}
		{@const n = count(f.value)}
		<button
			type="button"
			class="filter"
			aria-pressed={reportFilter.show === f.value}
			onclick={() => (reportFilter.show = f.value)}
			>{f.label}{#if n}&nbsp;({n}){/if}</button
		>
	{/each}
</div>

<ul class="items">
	{#each shown as r (r.kind + r.id)}
		{@const status = reportStatus(r)}
		{@const pic = imageUrl(r.pictures[0] ?? null)}
		<li>
			<a
				class="item"
				href="/admin/reports/{r.kind}/{r.id}"
				aria-current={selected === `${r.kind}/${r.id}` ? "page" : undefined}
			>
				<span class="pic"
					>{#if pic}<img src={pic} alt="" />{/if}</span
				>
				<span class="text">
					<span class="title-row">
						<strong>{r.title ?? "Deleted"}</strong>
						{#if status === "hidden"}<span class="tag bad"
								>Hidden ({r.open} reports)</span
							>{:else if status === "open"}<span class="tag open">Open</span
							>{:else}<span class="tag"
								>{r.deleted
									? "Deleted"
									: r.hidden_at
										? "Kept hidden"
										: "Kept up"}</span
							>{/if}
					</span>
					<span class="muted sub"
						>{r.deleted ? "Deleted by its owner" : what(r)} · by {r.owner ??
							"someone"} · {reasonLabel(
							r.reports[0]?.reason ?? ""
						)}{#if r.reports.length > 1}{` +${r.reports.length - 1} more`}{/if}</span
					>
				</span>
			</a>
		</li>
	{:else}
		<li class="none muted">
			{reportFilter.show === "open" ? "Nothing needs a look." : "Nothing here."}
		</li>
	{/each}
</ul>

<style>
	.filters {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		margin-bottom: 16px;
	}
	.filter {
		min-height: 36px;
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: transparent;
		color: var(--ink);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
	}
	.filter[aria-pressed="true"] {
		border-color: var(--accent);
		background: rgb(240 93 94 / 0.12);
	}
	.items {
		list-style: none;
		margin: 0;
		padding: 6px;
		display: grid;
		gap: 2px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.item {
		display: flex;
		gap: 10px;
		padding: 10px 12px;
		border-radius: var(--radius-small);
		color: inherit;
		text-decoration: none;
	}
	@media (hover: hover) {
		.item:hover {
			background: var(--surface-2);
		}
	}
	.item[aria-current="page"] {
		background: #2c2d34;
		box-shadow: inset 3px 0 0 var(--accent);
	}
	.pic {
		flex: none;
		width: 40px;
		height: 40px;
		border-radius: 8px;
		background: var(--surface-2);
		overflow: hidden;
	}
	.pic img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.text {
		flex: 1;
		min-width: 0;
		display: grid;
	}
	.title-row {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
	}
	.sub {
		font-size: 0.8125rem;
	}
	.tag {
		padding: 1px 8px;
		border-radius: 999px;
		background: #1e2a4a;
		color: var(--info);
		font-size: 0.75rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.tag.bad {
		background: rgb(242 162 154 / 0.14);
		color: var(--danger);
	}
	.tag.open {
		background: rgb(240 93 94 / 0.14);
		color: var(--accent);
	}
	.none {
		padding: 16px 12px;
	}
</style>
