<script lang="ts">
	import Check from "@lucide/svelte/icons/check";
	import Plus from "@lucide/svelte/icons/plus";
	import { toastFormError } from "$lib/formErrors.svelte";
	import { toast } from "$lib/toast.svelte";
	import { enhance } from "$app/forms";
	import { tick } from "svelte";
	import { MIN_PASSWORD_LENGTH } from "$lib/validation";
	import Avatar from "$lib/components/Avatar.svelte";
	import AvatarCropper from "$lib/components/AvatarCropper.svelte";
	import ConfirmDialog from "$lib/components/ConfirmDialog.svelte";
	import ProviderIcon from "$lib/components/ProviderIcon.svelte";
	import { ImageError, uploadAvatarBlob } from "$lib/upload";
	import type { ActionData, PageData } from "./$types";

	let { data, form }: { data: PageData; form: ActionData } = $props();
	// Errors from submitting are shown as toasts, wherever the page is scrolled to
	toastFormError(() => form);

	let busy = $state<string | null>(null);
	let confirmText = $state("");

	/**
	 * Shows a spinner label on the form being submitted and keeps typed values after an error.
	 * Success messages from the server are shown as toasts (errors by toastFormError).
	 */
	function submitting(section: string) {
		return () => {
			busy = section;
			return async ({
				result,
				update
			}: {
				result: { type: string; data?: Record<string, unknown> };
				update: (opts?: { reset?: boolean }) => Promise<void>;
			}) => {
				await update({ reset: section === "password" });
				busy = null;
				if (result.type === "success" && result.data?.success) {
					const { success, title } = result.data;
					toast(
						String(success),
						"success",
						5000,
						typeof title === "string" ? title : undefined
					);
				}
			};
		};
	}

	let avatarForm = $state<HTMLFormElement>();
	let avatarPath = $state("");

	let cropper = $state<ReturnType<typeof AvatarCropper>>();
	let deleteForm = $state<HTMLFormElement>();
	let deleteDialog = $state<ReturnType<typeof ConfirmDialog>>();
	let deleteConfirmed = false;

	async function pickAvatar(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file) return;
		try {
			await cropper?.open(file);
		} catch (e) {
			toast(
				e instanceof ImageError
					? `That picture didn’t work: ${e.message}.`
					: "Could not open your picture. Please try again.",
				"error"
			);
		}
	}

	async function uploadAvatar(blob: Blob) {
		if (!data.user) return;
		busy = "avatar";
		try {
			avatarPath = await uploadAvatarBlob(data.user.id, blob);
		} catch {
			busy = null;
			toast("Could not upload your picture. Please try again.", "error");
			return;
		}
		// The hidden input only gets the new path once the page has updated
		await tick();
		avatarForm?.requestSubmit();
	}

	const NAMES: Record<string, string> = {
		google: "Google",
		discord: "Discord"
	};
	const canDisconnect = $derived(data.loginCount > 1);

	const message = (section: string) =>
		form?.section === section ? form : null;
	const deleteReady = $derived(
		!!data.username &&
			confirmText.trim().toLowerCase() === data.username.toLowerCase()
	);
</script>

<!-- Phones: a tick or a plus on each login tile, and a word under it -->
{#snippet tileState(connected: boolean)}
	<span class="tile-badge" class:on={connected} aria-hidden="true"
		>{#if connected}<Check size={12} strokeWidth={3} />{:else}<Plus
				size={12}
				strokeWidth={3}
			/>{/if}</span
	>
	<span class="tile-state" aria-hidden="true"
		>{connected ? "Connected" : "Tap to connect"}</span
	>
{/snippet}

<svelte:head><title>Settings · Hear Me Out</title></svelte:head>

<a class="back-pill back" href="/me"
	><span class="arrow" aria-hidden="true">←</span><span class="label"
		>Back to My page</span
	></a
>
<h1>Settings</h1>

<div class="settings">
	<section class="card setting profile-card">
		<h2>Profile</h2>
		<p class="muted">How others see you.</p>
		<div class="profile">
			<div class="avatar-row">
				<Avatar name={data.username} path={data.avatarPath} size={80} />
				<div class="row">
					<label class="btn btn-secondary btn-small" aria-disabled={!!busy}>
						{busy === "avatar"
							? "Uploading…"
							: data.avatarPath
								? "Change picture"
								: "Upload picture"}
						<input
							class="file-input"
							type="file"
							accept="image/*"
							disabled={!!busy}
							onchange={pickAvatar}
						/>
					</label>
					{#if data.avatarPath}
						<form
							method="POST"
							action="?/removeAvatar"
							use:enhance={submitting("removeAvatar")}
						>
							<button class="link-button muted" type="submit" disabled={!!busy}
								>Remove</button
							>
						</form>
					{/if}
				</div>
			</div>
			<form
				bind:this={avatarForm}
				method="POST"
				action="?/avatar"
				hidden
				use:enhance={submitting("avatar")}
			>
				<input type="hidden" name="path" value={avatarPath} />
			</form>
			<AvatarCropper bind:this={cropper} onsave={uploadAvatar} />
			<form
				method="POST"
				action="?/username"
				class="form"
				use:enhance={submitting("username")}
			>
				<div class="field">
					<label for="username">Username</label>
					<input
						id="username"
						name="username"
						type="text"
						required
						minlength="3"
						maxlength="30"
						pattern="[a-zA-Z0-9_]+"
						autocomplete="nickname"
						value={message("username")?.username ?? data.username ?? ""}
					/>
					<small>Letters, numbers and underscores.</small>
				</div>
				<button class="btn" type="submit" disabled={busy === "username"}>
					{busy === "username" ? "Saving…" : "Save username"}
				</button>
			</form>
		</div>
	</section>

	<section class="card setting login-card">
		{#if data.logins.length}
			<div class="sub logins-block">
				<h2>Login and security</h2>
				<p class="muted">
					Connect more ways to log in. They all open this same account, with
					your username, rankings and templates.
				</p>
				<ul class="logins">
					<li class:connected={data.hasPassword}>
						<ProviderIcon provider="email" />
						{@render tileState(data.hasPassword)}
						<span class="login-name">Email and password</span>
						<span class="muted login-detail">
							{data.hasPassword
								? (data.email ?? "Connected")
								: "Set a password below to use it"}
						</span>
					</li>
					{#each data.logins as login (login.provider)}
						<li class:connected={login.connected}>
							<ProviderIcon provider={login.provider} />
							{@render tileState(login.connected)}
							<span class="login-name">{NAMES[login.provider]}</span>
							{#if login.connected}
								<span class="muted login-detail"
									>{login.email ?? "Connected"}</span
								>
								<form
									method="POST"
									action="?/unlink"
									use:enhance={() => {
										busy = `unlink-${login.provider}`;
										const name = NAMES[login.provider];
										return async ({ result, update }) => {
											await update();
											busy = null;
											// Errors are toasted by toastFormError
											if (result.type === "success")
												toast(
													`You can no longer log in with ${name}.`,
													"success",
													5000,
													`${name} disconnected`
												);
										};
									}}
								>
									<input type="hidden" name="provider" value={login.provider} />
									<button
										class="btn btn-secondary btn-small"
										type="submit"
										disabled={!canDisconnect ||
											busy === `unlink-${login.provider}`}
										title={canDisconnect
											? undefined
											: "Your only login method can’t be removed"}
									>
										{busy === `unlink-${login.provider}`
											? "Disconnecting…"
											: "Disconnect"}
									</button>
								</form>
							{:else}
								<span class="muted login-detail">Not connected</span>
								<!-- A plain form: the server sends the user on to Google/Discord -->
								<form method="POST" action="/auth/link">
									<input type="hidden" name="provider" value={login.provider} />
									<button class="btn btn-small" type="submit">Connect</button>
								</form>
							{/if}
						</li>
					{/each}
				</ul>
				<p class="muted tiles-hint">Tap a connected one to disconnect it.</p>
			</div>
		{/if}
		<div class="sub">
			<h3>Password</h3>
			{#if data.hasPassword}
				{#if data.email}<p class="muted">
						You log in as <strong>{data.email}</strong>.
					</p>{/if}
			{:else}
				<p class="muted">
					You signed up with Google or Discord. Set a password here if you also
					want to log in with
					{#if data.email}<strong>{data.email}</strong>{:else}your email{/if} and
					a password.
				</p>
			{/if}
			<form
				method="POST"
				action="?/password"
				class="form password-form"
				use:enhance={submitting("password")}
			>
				<!-- Helps password managers save the new password for the right account -->
				<input
					type="text"
					name="email"
					autocomplete="username"
					value={data.email ?? ""}
					hidden
					readonly
				/>
				<div class="field">
					<label for="password">New password</label>
					<input
						id="password"
						name="password"
						type="password"
						required
						minlength={MIN_PASSWORD_LENGTH}
						autocomplete="new-password"
					/>
					<small>At least {MIN_PASSWORD_LENGTH} characters.</small>
				</div>
				<div class="field">
					<label for="confirm">Repeat new password</label>
					<input
						id="confirm"
						name="confirm"
						type="password"
						required
						minlength={MIN_PASSWORD_LENGTH}
						autocomplete="new-password"
					/>
				</div>
				<button class="btn" type="submit" disabled={busy === "password"}>
					{busy === "password"
						? "Saving…"
						: data.hasPassword
							? "Change password"
							: "Set password"}
				</button>
			</form>
		</div>
	</section>

	<details class="setting danger">
		<summary>Delete account</summary>
		<div class="danger-body">
			<p>This permanently deletes:</p>
			<ul>
				<li>your account and username,</li>
				<li>all your tier lists,</li>
				<li>
					all your templates and their pictures, <strong
						>including the rankings other people made of them</strong
					>.
				</li>
			</ul>
			<p class="muted">This can’t be undone.</p>
			<form
				bind:this={deleteForm}
				method="POST"
				action="?/delete"
				class="form"
				use:enhance={({ cancel }) => {
					if (!deleteConfirmed) {
						cancel();
						deleteDialog?.open();
						return;
					}
					deleteConfirmed = false;
					return submitting("delete")();
				}}
			>
				<div class="field">
					<label for="delete-confirm"
						>Type <strong>{data.username}</strong> to confirm</label
					>
					<input
						id="delete-confirm"
						name="confirm"
						type="text"
						autocomplete="off"
						bind:value={confirmText}
					/>
				</div>
				<button
					class="btn btn-danger-solid"
					type="submit"
					disabled={!deleteReady || busy === "delete"}
				>
					{busy === "delete" ? "Deleting…" : "Delete my account"}
				</button>
			</form>
			<ConfirmDialog
				bind:this={deleteDialog}
				title="Delete your account?"
				message="Everything in it goes too: your tier lists, templates and pictures. This can’t be undone."
				confirmLabel="Delete account"
				cancelLabel="Keep my account"
				danger
				onconfirm={() => {
					deleteConfirmed = true;
					deleteForm?.requestSubmit();
				}}
			/>
		</div>
	</details>
</div>

<style>
	.back {
		margin: 0 0 12px;
	}
	h1 {
		margin: 0 0 20px;
		font-size: clamp(2rem, 5vw, 2.75rem);
	}
	.setting {
		max-width: 720px;
		margin-top: 16px;
		padding: 20px;
	}
	.setting h2 {
		margin: 0 0 2px;
		font-family: var(--font-body);
		font-size: 1.125rem;
		font-weight: 700;
		letter-spacing: 0;
	}
	.setting h3 {
		margin: 0 0 2px;
		font-family: var(--font-body);
		font-size: 1rem;
		font-weight: 700;
		letter-spacing: 0;
	}
	.setting > p,
	.sub > p {
		margin: 0 0 14px;
		font-size: 0.875rem;
	}
	.setting .form {
		margin-top: 0;
		max-width: none;
	}
	.setting .btn {
		justify-self: start;
	}
	.profile {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 24px;
		align-items: start;
	}
	.avatar-row {
		display: grid;
		justify-items: center;
		gap: 10px;
	}
	.avatar-row .row {
		flex-direction: column;
		gap: 6px;
	}
	.avatar-row label {
		cursor: pointer;
		position: relative;
	}
	.file-input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
		overflow: hidden;
	}
	.avatar-row label[aria-disabled="true"] {
		opacity: 0.6;
		cursor: default;
	}
	.avatar-row label:has(:focus-visible) {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	.avatar-row form {
		margin: 0;
	}
	.sub + .sub {
		margin-top: 18px;
		padding-top: 18px;
		border-top: 1px solid var(--line);
	}
	.logins {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 12px;
	}
	.logins li {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.tile-badge,
	.tile-state,
	.tiles-hint {
		display: none;
	}
	.logins form {
		margin: 0 0 0 auto;
	}
	.setting .logins .btn {
		margin: 0;
	}
	.login-name {
		flex: none;
		width: 170px;
		font-weight: 600;
	}
	.login-detail {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.875rem;
	}
	.danger {
		max-width: 720px;
		margin-top: 16px;
		padding: 16px 20px;
		border-radius: var(--radius);
		border: 1px solid #3a2a2b;
	}
	.danger summary {
		color: var(--danger);
		font-weight: 700;
		cursor: pointer;
	}
	.danger-body {
		display: grid;
		gap: 4px;
		margin-top: 12px;
	}
	.danger-body p {
		margin: 0;
	}
	.danger ul {
		margin: 0 0 8px;
		padding-left: 20px;
	}
	.danger .form {
		margin-top: 8px;
	}
	.btn-danger-solid {
		background: transparent;
		border-color: var(--surface-3);
		color: var(--danger);
	}
	.btn-danger-solid:hover {
		background: color-mix(in srgb, var(--danger) 12%, transparent);
		border-color: var(--danger-strong);
	}
	/* Desktop: everything fits on one screen. Profile and delete on the left,
	   login methods and password on the right */
	@media (min-width: 960px) {
		.settings {
			display: grid;
			grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
			grid-template-rows: auto 1fr;
			gap: 16px 20px;
			align-items: start;
		}
		.settings > * {
			max-width: none;
			margin-top: 0;
		}
		.login-card {
			grid-column: 2;
			grid-row: 1 / span 2;
		}
		.password-form {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: start;
		}
		.password-form > button {
			grid-column: 1 / -1;
		}
	}
	@media (max-width: 560px) {
		.profile {
			grid-template-columns: 1fr;
		}
		.avatar-row {
			grid-template-columns: auto 1fr;
			justify-items: start;
			align-items: center;
		}
		.avatar-row .row {
			flex-direction: row;
			align-items: center;
			gap: 12px;
		}
		.avatar-row .link-button {
			text-decoration: underline;
		}
		/* Phones: the login methods become tiles with just the logo */
		.logins {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 8px;
		}
		.logins li {
			position: relative;
			flex-direction: column;
			gap: 8px;
			padding: 14px 6px 10px;
			border-radius: 12px;
			border: 2px solid var(--line);
			background: var(--surface-deep);
			text-align: center;
		}
		.logins li.connected {
			border-color: var(--accent);
		}
		.login-name {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.login-detail {
			display: none;
		}
		.tile-state {
			display: block;
			color: var(--ink-soft);
			font-size: 0.75rem;
		}
		.tile-badge {
			position: absolute;
			top: 38px;
			left: calc(50% + 8px);
			display: grid;
			place-items: center;
			width: 20px;
			height: 20px;
			border-radius: 50%;
			border: 2px solid var(--surface-deep);
			background: var(--surface-3);
			color: var(--ink);
		}
		.tile-badge.on {
			background: var(--accent);
			color: var(--accent-ink);
		}
		.tiles-hint {
			display: block;
			margin: 8px 0 0;
			font-size: 0.875rem;
		}
		.logins form {
			margin: 0;
		}
		/* The whole tile is the button */
		.logins form .btn {
			position: absolute;
			inset: 0;
			min-height: 0;
			border: none;
			border-radius: 12px;
			background: transparent;
			color: transparent;
			font-size: 0;
		}
		.logins form .btn:disabled {
			opacity: 1;
		}
	}
</style>
