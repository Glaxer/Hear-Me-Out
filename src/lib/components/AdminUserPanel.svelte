<script lang="ts">
	import { tick } from "svelte";
	import { enhance } from "$app/forms";
	import type { SubmitFunction } from "@sveltejs/kit";
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import Avatar from "./Avatar.svelte";
	import ConfirmDialog from "./ConfirmDialog.svelte";
	import ProviderIcon from "./ProviderIcon.svelte";
	import {
		SUSPEND_LENGTHS,
		device,
		isDuplicateTitle,
		suspendedUntil,
		when,
		type AdminContent,
		type AdminUserDetail
	} from "$lib/admin";
	import { formatLabel } from "$lib/formats";
	import { toastFailure } from "$lib/formErrors.svelte";
	import { toast } from "$lib/toast.svelte";
	import { USERNAME_PATTERN } from "$lib/validation";

	let { user, me }: { user: AdminUserDetail; me: string } = $props();

	let busy = $state(false);
	let suspendDialog = $state<HTMLDialogElement>();
	let renameDialog = $state<HTMLDialogElement>();
	let logoutForm = $state<HTMLFormElement>();
	let confirmLogout = $state<ConfirmDialog>();
	let length = $state("7");
	let reason = $state("");
	let newName = $state("");
	/** Errors inside the dialogs show there: a toast would sit behind the dialog's dark backdrop. */
	let dialogError = $state("");
	const SHORT = 3;
	let confirmDelete = $state<ConfirmDialog>();
	let deleteForm = $state<HTMLFormElement>();
	let deleting = $state<AdminContent | null>(null);
	const titles = $derived(user.templates.map((t) => t.title));
	const templatesFirstDupes = $derived(
		[...user.templates].sort(
			(a, b) =>
				Number(isDuplicateTitle(b.title, titles)) -
				Number(isDuplicateTitle(a.title, titles))
		)
	);

	async function askDelete(row: AdminContent) {
		deleting = row;
		await tick();
		confirmDelete?.open();
	}
	let showAll = $state<Record<string, boolean>>({});

	const isMe = $derived(user.id === me);
	const lengthLabel = $derived(
		SUSPEND_LENGTHS.find((l) => l.value === length)?.label ?? ""
	);
	const lastActive = $derived(
		user.sessions[0]?.active_at ?? user.last_sign_in_at
	);
	const identity = (provider: string) =>
		user.identities.find((i) => i.provider === provider) ?? null;

	const submit: SubmitFunction = ({ formElement }) => {
		busy = true;
		dialogError = "";
		const inDialog = !!formElement.closest("dialog");
		return async ({ result, update }) => {
			if (inDialog && result.type === "failure")
				dialogError =
					typeof result.data?.error === "string"
						? result.data.error
						: "Something went wrong. Please try again.";
			else toastFailure(result);
			if (result.type === "success") {
				suspendDialog?.close();
				renameDialog?.close();
				const message = result.data?.message;
				if (typeof message === "string") toast(message, "success");
			}
			await update({ reset: false });
			busy = false;
		};
	};

	function openRename() {
		newName = user.username;
		dialogError = "";
		renameDialog?.showModal();
	}

	function openSuspend() {
		length = "7";
		reason = "";
		dialogError = "";
		suspendDialog?.showModal();
	}
</script>

<div class="panel">
	<div class="who">
		<Avatar name={user.username} path={user.avatar_path} size={56} />
		<div class="who-text">
			<h2 class="name">{user.username}</h2>
			<p class="muted small">
				{user.email ?? "No email"} · joined {when(user.joined_at)}
			</p>
		</div>
	</div>

	{#if user.flagged}
		<div class="suspended">
			<strong>Flagged name</strong>
			<span class="muted"
				>The username filter would refuse “{user.username}” today. Rename them
				if it’s offensive.</span
			>
		</div>
	{/if}

	{#if user.banned_until}
		<div class="suspended">
			<strong>{suspendedUntil(user.banned_until)}</strong>
			{#if user.suspension}
				<span class="muted"
					>By {user.suspension.by ?? "an admin"} on {when(
						user.suspension.created_at
					)}{#if user.suspension.reason}: “{user.suspension.reason}”{/if}</span
				>
			{/if}
		</div>
	{/if}

	<div class="actions">
		<button
			type="button"
			class="btn btn-secondary btn-small"
			onclick={openRename}>Rename</button
		>
		<form
			method="POST"
			action="?/logout"
			bind:this={logoutForm}
			use:enhance={submit}
		>
			<button
				type="button"
				class="btn btn-secondary btn-small"
				disabled={busy || user.sessions.length === 0}
				onclick={() => confirmLogout?.open()}>Log out everywhere</button
			>
		</form>
		{#if user.banned_until}
			<form method="POST" action="?/lift" use:enhance={submit}>
				<button class="btn btn-small btn-bad" disabled={busy}
					>Lift suspension</button
				>
			</form>
		{:else if !isMe}
			<button type="button" class="btn btn-small btn-bad" onclick={openSuspend}
				>Suspend</button
			>
		{/if}
	</div>

	<div class="stats">
		<div class="stat">
			<strong>{when(lastActive)}</strong><span class="muted">Last active</span>
		</div>
		<div class="stat">
			<strong>{when(user.last_sign_in_at)}</strong><span class="muted"
				>Last real login</span
			>
		</div>
		<div class="stat">
			<strong>{user.templates.length}</strong><span class="muted"
				>Templates</span
			>
		</div>
		<div class="stat">
			<strong>{user.rankings.length}</strong><span class="muted">Rankings</span>
		</div>
	</div>

	<section>
		<h3>Login methods</h3>
		<div class="methods">
			<div class="method" class:off={!user.has_password}>
				<ProviderIcon provider="email" size={32} />
				<span class="method-text">
					<strong>Email and password</strong>
					<span class="muted"
						>{user.has_password
							? `${user.email ?? ""} · ${user.email_confirmed ? "confirmed" : "not confirmed"}`
							: "No password set"}</span
					>
				</span>
			</div>
			{#each ["google", "discord"] as provider (provider)}
				{@const linked = identity(provider)}
				<div class="method" class:off={!linked}>
					<ProviderIcon {provider} size={32} />
					<span class="method-text">
						<strong>{provider === "google" ? "Google" : "Discord"}</strong>
						<span class="muted"
							>{linked
								? `${linked.email ?? "Linked"} · linked ${when(linked.created_at)}`
								: "Not linked"}</span
						>
					</span>
				</div>
			{/each}
		</div>
	</section>

	<section>
		<h3>
			Logged in on <span class="muted count">({user.sessions.length})</span>
		</h3>
		{#each showAll.sessions ? user.sessions : user.sessions.slice(0, SHORT) as s (s.id)}
			<div class="line">
				<span>{device(s.user_agent)}</span>
				<span class="muted">{when(s.active_at)}</span>
			</div>
		{:else}
			<p class="line muted">Not logged in anywhere.</p>
		{/each}
		{#if !showAll.sessions && user.sessions.length > SHORT}
			<button
				type="button"
				class="show-all"
				onclick={() => (showAll.sessions = true)}
				>Show all {user.sessions.length}</button
			>
		{/if}
	</section>

	{#each [{ label: "Templates", rows: templatesFirstDupes, kind: "template" }, { label: "Rankings", rows: user.rankings, kind: "ranking" }] as group (group.kind)}
		{@const all = showAll[group.kind]}
		<section>
			<h3>
				{group.label}
				<span class="muted count">({group.rows.length})</span>
			</h3>
			{#each all ? group.rows : group.rows.slice(0, SHORT) as row (row.id)}
				{@const dupe =
					group.kind === "template" && isDuplicateTitle(row.title, titles)}
				<div class="line">
					<a
						class="link"
						href={group.kind === "template"
							? `/templates/${row.id}`
							: `/lists/${row.id}`}
					>
						<strong>{row.title}</strong>
						<span class="muted"
							>· {formatLabel(row.format)} · {row.visibility}{#if group.kind === "template"}{` · ${row.rankings ?? 0} ranking${row.rankings === 1 ? "" : "s"}`}{/if}</span
						>
					</a>
					{#if dupe}
						<span class="tag">Duplicate</span>
						<button
							type="button"
							class="delete"
							disabled={busy}
							onclick={() => askDelete(row)}>Delete</button
						>
					{:else}
						<ChevronRight size={16} aria-hidden="true" />
					{/if}
				</div>
			{:else}
				<p class="line muted">None yet.</p>
			{/each}
			{#if !all && group.rows.length > SHORT}
				<button
					type="button"
					class="show-all"
					onclick={() => (showAll[group.kind] = true)}
					>Show all {group.rows.length}</button
				>
			{/if}
		</section>
	{/each}
	<form
		method="POST"
		action="?/deleteTemplate"
		bind:this={deleteForm}
		use:enhance={submit}
		hidden
	>
		<input type="hidden" name="id" value={deleting?.id ?? ""} />
	</form>
</div>

<ConfirmDialog
	bind:this={confirmDelete}
	title="Delete “{deleting?.title ?? ''}”?"
	message={deleting?.rankings
		? `It has ${deleting.rankings} ranking${deleting.rankings === 1 ? "" : "s"}, which are deleted with it. This can’t be undone.`
		: "Nobody has ranked it. This can’t be undone."}
	confirmLabel="Delete"
	danger
	onconfirm={() => deleteForm?.requestSubmit()}
/>

<ConfirmDialog
	bind:this={confirmLogout}
	title="Log {user.username} out everywhere?"
	message="They’re logged out on every device the next time their browser checks in. They can log straight back in."
	confirmLabel="Log out"
	onconfirm={() => logoutForm?.requestSubmit()}
/>

<dialog
	bind:this={suspendDialog}
	class="admin-dialog"
	aria-labelledby="suspend-title"
	onclick={(e) => e.target === suspendDialog && suspendDialog?.close()}
>
	<form method="POST" action="?/suspend" use:enhance={submit} class="inner">
		<h2 id="suspend-title">Suspend {user.username}?</h2>
		<p class="muted">
			They’re logged out everywhere and can’t log in until it ends. Their
			account, templates and rankings stay.
		</p>
		<fieldset class="lengths">
			<legend class="visually-hidden">How long</legend>
			{#each SUSPEND_LENGTHS as l (l.value)}
				<label class="length">
					<input
						type="radio"
						name="length"
						value={l.value}
						bind:group={length}
					/>
					{l.label}
				</label>
			{/each}
		</fieldset>
		<label class="field">
			<span class="label"
				>Reason <span class="muted">(only admins see it)</span></span
			>
			<input name="reason" type="text" maxlength="300" bind:value={reason} />
		</label>
		{#if dialogError}<p class="dialog-error" role="alert">{dialogError}</p>{/if}
		<div class="buttons">
			<button
				type="button"
				class="btn btn-secondary"
				onclick={() => suspendDialog?.close()}>Cancel</button
			>
			<button class="btn" disabled={busy}
				>{length === "forever"
					? "Suspend"
					: `Suspend for ${lengthLabel}`}</button
			>
		</div>
	</form>
</dialog>

<dialog
	bind:this={renameDialog}
	class="admin-dialog"
	aria-labelledby="rename-title"
	onclick={(e) => e.target === renameDialog && renameDialog?.close()}
>
	<form method="POST" action="?/rename" use:enhance={submit} class="inner">
		<h2 id="rename-title">Rename {user.username}</h2>
		<label class="field">
			<span class="label">New username</span>
			<input
				name="username"
				type="text"
				required
				minlength="3"
				maxlength="30"
				pattern="[a-zA-Z0-9_]+"
				bind:value={newName}
				aria-invalid={dialogError ? "true" : undefined}
				oninput={() => (dialogError = "")}
			/>
		</label>
		<p class="muted small">
			3–30 letters, numbers and underscores. Their rankings’ titles keep the old
			name.
		</p>
		{#if dialogError}<p class="dialog-error" role="alert">{dialogError}</p>{/if}
		<div class="buttons">
			<button
				type="button"
				class="btn btn-secondary"
				onclick={() => renameDialog?.close()}>Cancel</button
			>
			<button
				class="btn"
				disabled={busy ||
					!USERNAME_PATTERN.test(newName) ||
					newName === user.username}>Rename</button
			>
		</div>
	</form>
</dialog>

<style>
	.small {
		font-size: 0.875rem;
	}
	.panel {
		display: grid;
		gap: 18px;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.who-text {
		min-width: 0;
	}
	.name {
		margin: 0;
		font-size: 1.625rem;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.who-text p {
		margin: 2px 0 0;
		overflow-wrap: anywhere;
	}
	.suspended {
		display: grid;
		padding: 12px 14px;
		border-radius: var(--radius-small);
		border: 1px solid rgb(255 138 138 / 0.4);
		background: rgb(255 138 138 / 0.08);
		font-size: 0.875rem;
	}
	.suspended strong {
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
	.stats {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 8px;
	}
	.stat {
		display: grid;
		padding: 12px;
		border-radius: var(--radius-small);
		background: var(--surface-deep);
	}
	.stat strong {
		font-family: var(--font-display);
		font-size: 1.375rem;
		line-height: 1.2;
	}
	.stat span {
		font-size: 0.8125rem;
	}
	h3 {
		margin: 0 0 8px;
		font-size: 0.9375rem;
	}
	.methods {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
	}
	.method {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		padding: 10px 12px;
		border: 1px solid var(--line);
		border-radius: var(--radius-small);
	}
	.method.off {
		opacity: 0.5;
	}
	.method-text {
		display: grid;
		min-width: 0;
		font-size: 0.875rem;
	}
	.method-text .muted {
		font-size: 0.8125rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.line {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		margin: 0;
		padding: 10px 0;
		border-top: 1px solid var(--line);
		font-size: 0.875rem;
	}
	.count {
		font-weight: 400;
	}
	.show-all {
		margin-top: 4px;
		padding: 8px 0;
		border: none;
		background: none;
		color: var(--ink);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		text-decoration: underline;
		cursor: pointer;
	}
	.link {
		flex: 1;
		min-width: 0;
		color: inherit;
		text-decoration: none;
	}
	.tag {
		flex: none;
		padding: 1px 8px;
		border-radius: 999px;
		background: #1e2a4a;
		color: var(--info);
		font-size: 0.75rem;
		font-weight: 600;
	}
	.delete {
		flex: none;
		padding: 4px 10px;
		border-radius: 999px;
		border: 1px solid rgb(242 162 154 / 0.5);
		background: transparent;
		color: var(--danger);
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 600;
		cursor: pointer;
	}
	@media (hover: hover) {
		.link:hover strong {
			text-decoration: underline;
		}
	}
	.admin-dialog {
		width: min(460px, calc(100vw - 32px));
		padding: 0;
		border: none;
		border-radius: 20px;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.admin-dialog::backdrop {
		background: rgba(0, 0, 0, 0.6);
	}
	.inner {
		display: grid;
		gap: 14px;
		padding: 24px;
	}
	.inner h2,
	.inner p {
		margin: 0;
	}
	.inner h2 {
		font-size: 1.5rem;
	}
	.lengths {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin: 0;
		padding: 0;
		border: none;
	}
	.length {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 14px;
		border: 1px solid var(--line);
		border-radius: var(--radius-small);
		cursor: pointer;
	}
	.length:has(input:checked) {
		border-color: var(--accent);
		background: rgb(240 93 94 / 0.1);
	}
	.length input {
		accent-color: var(--accent);
		margin: 0;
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
	@media (max-width: 860px) {
		.methods {
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 560px) {
		.stats {
			grid-template-columns: 1fr 1fr;
		}
		.inner {
			padding: 14px 16px 24px;
		}
		.buttons .btn {
			flex: 1;
			padding-inline: 12px;
			white-space: nowrap;
		}
	}
</style>
