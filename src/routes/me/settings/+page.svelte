<script lang="ts">
	import { toastFormError } from "$lib/formErrors.svelte";
	import { toast } from "$lib/toast.svelte";
	import { enhance } from "$app/forms";
	import { tick } from "svelte";
	import { MIN_PASSWORD_LENGTH } from "$lib/validation";
	import Avatar from "$lib/components/Avatar.svelte";
	import AvatarCropper from "$lib/components/AvatarCropper.svelte";
	import ConfirmDialog from "$lib/components/ConfirmDialog.svelte";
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

<svelte:head><title>Settings · Hear Me Out</title></svelte:head>

<p class="muted back"><a href="/me">← My page</a></p>
<h1>Settings</h1>

<section class="card setting">
	<h2>Profile picture</h2>
	<p class="muted">Shown next to your name.</p>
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
</section>

<section class="card setting">
	<h2>Username</h2>
	<p class="muted">Shown on your tier lists and templates.</p>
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
</section>

{#if data.logins.length}
	<section class="card setting">
		<h2>Login methods</h2>
		<p class="muted">
			Connect more ways to log in. They all open this same account, with your
			username, rankings and templates.
		</p>
		<ul class="logins">
			<li>
				<span class="login-name">Email and password</span>
				<span class="muted login-detail">
					{data.hasPassword
						? (data.email ?? "Connected")
						: "Set a password below to use it"}
				</span>
			</li>
			{#each data.logins as login (login.provider)}
				<li>
					<span class="login-name">{NAMES[login.provider]}</span>
					{#if login.connected}
						<span class="muted login-detail">{login.email ?? "Connected"}</span>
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
								disabled={!canDisconnect || busy === `unlink-${login.provider}`}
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
	</section>
{/if}

<section class="card setting">
	<h2>Password</h2>
	{#if data.hasPassword}
		{#if data.email}<p class="muted">
				You log in as <strong>{data.email}</strong>.
			</p>{/if}
	{:else}
		<p class="muted">
			You signed up with Google or Discord. Set a password here if you also want
			to log in with
			{#if data.email}<strong>{data.email}</strong>{:else}your email{/if} and a password.
		</p>
	{/if}
	<form
		method="POST"
		action="?/password"
		class="form"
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
</section>

<section class="card setting danger">
	<h2>Delete account</h2>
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
</section>

<style>
	.avatar-row {
		display: flex;
		align-items: center;
		gap: 20px;
		flex-wrap: wrap;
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
		outline: 2px solid var(--ink);
		outline-offset: 2px;
	}
	.back {
		margin: 0 0 8px;
	}
	.setting {
		max-width: 640px;
		margin-top: 20px;
	}
	.setting h2 {
		margin: 0 0 4px;
		font-size: 1.25rem;
	}
	.setting > p {
		margin: 0 0 12px;
	}
	.setting .form {
		margin-top: 8px;
	}
	.setting .btn {
		justify-self: start;
	}
	.logins {
		list-style: none;
		margin: 12px 0 0;
		padding: 0;
	}
	.logins li {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 52px;
		padding: 8px 0;
		border-top: 1px solid var(--line);
	}
	.logins form {
		margin: 0 0 0 auto;
	}
	.setting .logins .btn {
		margin: 0;
	}
	.login-name {
		flex: none;
		width: 190px;
		font-weight: 600;
	}
	.login-detail {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.9375rem;
	}
	@media (max-width: 480px) {
		.login-name {
			width: auto;
		}
		.logins li {
			flex-wrap: wrap;
			row-gap: 2px;
		}
		.login-detail {
			order: 3;
			flex-basis: 100%;
		}
	}
	.danger {
		border-color: color-mix(in srgb, var(--danger) 45%, var(--line));
	}
	.danger h2 {
		color: var(--danger);
	}
	.danger ul {
		margin: 0 0 8px;
		padding-left: 20px;
	}
	.btn-danger-solid {
		background: var(--danger);
		border-color: var(--danger);
		color: #fff;
	}
</style>
