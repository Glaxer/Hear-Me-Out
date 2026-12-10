<script lang="ts">
	import { enhance } from "$app/forms";
	import type { SubmitFunction } from "@sveltejs/kit";
	import { imageUrl } from "$lib/images";
	import { formatLabel } from "$lib/formats";
	import { when } from "$lib/admin";
	import { toastFailure } from "$lib/formErrors.svelte";
	import { toast } from "$lib/toast.svelte";
	import { reasonLabel, reportStatus, type AdminReport } from "$lib/reports";
	import type { TemplateFormat } from "$lib/types";

	let { report }: { report: AdminReport } = $props();

	let busy = $state(false);
	const status = $derived(reportStatus(report));
	const href = $derived(
		report.kind === "template"
			? `/templates/${report.id}`
			: `/lists/${report.id}`
	);
	const firstOpen = $derived(
		[...report.reports].reverse().find((r) => !r.handled_at)
	);

	const submit: SubmitFunction = () => {
		busy = true;
		return async ({ result, update }) => {
			toastFailure(result);
			if (result.type === "success" && typeof result.data?.message === "string")
				toast(result.data.message, "success");
			await update({ reset: false });
			busy = false;
		};
	};
</script>

<div class="panel">
	{#if report.pictures.length}
		<div class="strip" aria-hidden="true">
			{#each report.pictures as p (p)}
				<img src={imageUrl(p)} alt="" />
			{/each}
		</div>
	{/if}

	<div>
		<div class="title-row">
			<h2>{report.title ?? "Deleted"}</h2>
			{#if status === "hidden"}<span class="tag bad"
					>Hidden ({report.open} reports)</span
				>{:else if status === "open"}<span class="tag open">Open</span
				>{:else}<span class="tag"
					>{report.deleted
						? "Deleted"
						: report.hidden_at
							? "Kept hidden"
							: "Kept up"}</span
				>{/if}
		</div>
		<p class="muted small">
			{#if report.deleted}
				Deleted by its owner
			{:else}
				{formatLabel(report.format as TemplateFormat)}
				{report.kind === "template" ? "template" : "ranking"} · {report.visibility}
				· by
				{#if report.owner_id}<a href="/admin/users/{report.owner_id}"
						>{report.owner ?? "someone"}</a
					>{:else}someone{/if}
				· <a {href}>Open it</a>
			{/if}
		</p>
	</div>

	{#if status === "hidden"}
		<div class="note bad">
			<strong>Hidden automatically</strong>
			<span class="muted"
				>It reached 3 reports from different people{firstOpen
					? ` (the first ${when(firstOpen.created_at).toLowerCase()})`
					: ""}. Only its owner can see it until you decide.</span
			>
		</div>
	{/if}

	{#if !report.deleted}
		<form method="POST" action="?/resolve" use:enhance={submit} class="actions">
			{#if report.hidden_at}
				<button class="btn btn-small" name="keep" value="0" disabled={busy}
					>Bring it back</button
				>
				{#if report.open > 0}
					<button
						class="btn btn-small btn-bad"
						name="keep"
						value="1"
						disabled={busy}>Keep it hidden</button
					>
				{/if}
			{:else}
				{#if report.open > 0}
					<button class="btn btn-small" name="keep" value="0" disabled={busy}
						>Keep it up</button
					>
				{/if}
				<button
					class="btn btn-small btn-bad"
					name="keep"
					value="1"
					disabled={busy}>Hide it</button
				>
			{/if}
			{#if report.owner_id}
				<a
					class="btn btn-secondary btn-small"
					href="/admin/users/{report.owner_id}"
					>Go to {report.owner ?? "the owner"}</a
				>
			{/if}
		</form>
	{/if}

	<section>
		<h3>Reports <span class="muted count">({report.reports.length})</span></h3>
		{#each report.reports as r, i (i)}
			<div class="report" class:done={!!r.handled_at}>
				<div class="report-top">
					<strong>{reasonLabel(r.reason)}</strong>
					<span class="muted">{when(r.created_at)}</span>
				</div>
				<span class="muted"
					>{[
						`by ${r.reporter ?? "a deleted account"}`,
						r.note ? `“${r.note}”` : "",
						r.handled_at ? "handled" : ""
					]
						.filter(Boolean)
						.join(" · ")}</span
				>
			</div>
		{/each}
	</section>
</div>

<style>
	.panel {
		display: grid;
		gap: 16px;
	}
	.strip {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 4px;
		max-width: 360px;
	}
	.strip img {
		width: 100%;
		aspect-ratio: 1;
		object-fit: cover;
		border-radius: 6px;
		display: block;
	}
	.title-row {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	h2 {
		margin: 0;
		font-size: 1.625rem;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.small {
		margin: 2px 0 0;
		font-size: 0.875rem;
	}
	.small a {
		color: var(--ink);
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
	.note {
		display: grid;
		padding: 12px 14px;
		border-radius: var(--radius-small);
		font-size: 0.875rem;
	}
	.note.bad {
		border: 1px solid rgb(242 162 154 / 0.4);
		background: rgb(242 162 154 / 0.08);
	}
	.note.bad strong {
		color: var(--danger);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.btn-bad {
		border: 2px solid rgb(242 162 154 / 0.5);
		background: transparent;
		color: var(--danger);
	}
	h3 {
		margin: 0 0 4px;
		font-size: 0.9375rem;
	}
	.count {
		font-weight: 400;
	}
	.report {
		display: grid;
		padding: 10px 0;
		border-top: 1px solid var(--line);
		font-size: 0.875rem;
	}
	.report.done {
		opacity: 0.6;
	}
	.report-top {
		display: flex;
		justify-content: space-between;
		gap: 10px;
	}
	.report-top .muted {
		white-space: nowrap;
	}
</style>
