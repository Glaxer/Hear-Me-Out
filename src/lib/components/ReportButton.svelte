<script lang="ts">
	import { onMount } from "svelte";
	import { page } from "$app/state";
	import { replaceState } from "$app/navigation";
	import Flag from "@lucide/svelte/icons/flag";
	import { openAuth } from "$lib/authDialog.svelte";
	import { REPORT_REASONS, type ReportKind } from "$lib/reports";
	import { toast } from "$lib/toast.svelte";
	import { tooltip } from "$lib/tooltip";

	let {
		kind,
		id,
		title,
		loggedIn,
		variant = "round"
	}: {
		kind: ReportKind;
		id: string;
		title: string;
		loggedIn: boolean;
		/** "round": the template page's icon row. "small": next to small header buttons. */
		variant?: "round" | "small";
	} = $props();

	const noun = $derived(kind === "template" ? "template" : "ranking");
	let dialog = $state<HTMLDialogElement>();
	let reason = $state("");
	let note = $state("");
	let sending = $state(false);
	let error = $state("");

	function open() {
		if (!loggedIn) {
			const back = new URL(page.url);
			back.searchParams.set("report", "1");
			openAuth("login", back.pathname + back.search, "report");
			return;
		}
		reason = "";
		note = "";
		error = "";
		dialog?.showModal();
	}

	// Back from logging in after pressing Report: carry on where they were
	onMount(() => {
		if (!loggedIn || !page.url.searchParams.has("report")) return;
		const url = new URL(page.url);
		url.searchParams.delete("report");
		setTimeout(() => {
			replaceState(url, page.state);
			open();
		});
	});

	async function send(e: SubmitEvent) {
		e.preventDefault();
		if (!reason) {
			error = "Pick a reason.";
			return;
		}
		sending = true;
		error = "";
		try {
			const res = await fetch("/api/report", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ kind, id, reason, note })
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) {
				error = body.error ?? "Could not send the report. Please try again.";
				return;
			}
			dialog?.close();
			toast("Thanks. An admin will take a look.", "success", 5000, "Reported");
		} catch {
			error = "Could not send the report. Please try again.";
		} finally {
			sending = false;
		}
	}
</script>

<button
	type="button"
	class={variant === "round" ? "round" : "btn btn-secondary btn-small small"}
	aria-label="Report this {noun}"
	use:tooltip={"Report"}
	onclick={open}
	><Flag size={variant === "round" ? 19 : 16} aria-hidden="true" /></button
>

<dialog
	bind:this={dialog}
	class="report-dialog"
	aria-labelledby="report-title"
	onclick={(e) => e.target === dialog && dialog?.close()}
>
	<form class="inner" onsubmit={send}>
		<h2 id="report-title">Report this {noun}</h2>
		<p class="muted">
			What’s wrong with “{title}”? Only the site’s admins see reports, never who
			made them.
		</p>
		<fieldset class="reasons">
			<legend class="visually-hidden">Reason</legend>
			{#each REPORT_REASONS as r (r.value)}
				<label class="reason">
					<input
						type="radio"
						name="reason"
						value={r.value}
						bind:group={reason}
					/>
					{r.label}
				</label>
			{/each}
		</fieldset>
		<label class="field">
			<span class="label"
				>Anything to add? <span class="muted">(optional)</span></span
			>
			<textarea
				rows="2"
				maxlength="300"
				placeholder="e.g. which picture"
				bind:value={note}></textarea>
		</label>
		{#if error}<p class="dialog-error" role="alert">{error}</p>{/if}
		<div class="buttons">
			<button
				type="button"
				class="btn btn-secondary"
				onclick={() => dialog?.close()}>Cancel</button
			>
			<button class="btn" disabled={sending}
				>{sending ? "Sending…" : "Send report"}</button
			>
		</div>
	</form>
</dialog>

<style>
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
	.small {
		padding-inline: 12px;
	}
	.report-dialog {
		width: min(460px, calc(100vw - 32px));
		padding: 0;
		border: none;
		border-radius: 20px;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.report-dialog::backdrop {
		background: rgba(0, 0, 0, 0.6);
	}
	.inner {
		display: grid;
		gap: 14px;
		padding: 24px;
	}
	h2,
	p {
		margin: 0;
	}
	h2 {
		font-size: 1.5rem;
	}
	.reasons {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		border: none;
	}
	.reason {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 11px 14px;
		border: 1px solid var(--line);
		border-radius: var(--radius-small);
		cursor: pointer;
	}
	.reason:has(input:checked) {
		border-color: var(--accent);
		background: rgb(240 93 94 / 0.1);
	}
	.reason input {
		margin: 0;
		accent-color: var(--accent);
	}
	.field {
		display: grid;
		gap: 6px;
	}
	.label {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.label .muted {
		font-weight: 400;
	}
	textarea {
		width: 100%;
		box-sizing: border-box;
		padding: 10px 12px;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--bg);
		color: var(--ink);
		font: inherit;
		resize: vertical;
	}
	.dialog-error {
		padding: 10px 12px;
		border-radius: var(--radius-small);
		border: 1px solid rgb(242 162 154 / 0.5);
		background: rgb(242 162 154 / 0.1);
		color: var(--danger);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.buttons {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	@media (max-width: 560px) {
		.inner {
			padding: 14px 16px 24px;
		}
		.buttons .btn {
			flex: 1;
		}
	}
</style>
