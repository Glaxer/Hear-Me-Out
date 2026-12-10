<script lang="ts">
	import X from "@lucide/svelte/icons/x";
	import { enhance } from "$app/forms";
	import { goto } from "$app/navigation";
	import { authDialog, authPreview } from "$lib/authDialog.svelte";
	import OAuthButtons from "./OAuthButtons.svelte";
	import Turnstile, { captchaEnabled } from "./Turnstile.svelte";
	import { MIN_PASSWORD_LENGTH } from "$lib/validation";

	let dialog = $state<HTMLDialogElement>();
	let turnstile = $state<Turnstile>();
	let captchaToken = $state<string | null>(null);
	let submitting = $state(false);
	let error = $state<string | null>(null);
	let checkEmail = $state(false);
	let email = $state("");
	let username = $state("");
	let providers = $state<string[]>([]);
	let providersLoaded = false;
	// Stays rendered after closing, so the sheet doesn't empty while it slides away
	let rendered = $state(false);

	const login = $derived(authDialog.mode === "login");
	const query = $derived(
		authDialog.redirectTo
			? `?redirectTo=${encodeURIComponent(authDialog.redirectTo)}`
			: ""
	);
	// The popup says what it's for: saving a ranking, a quick tier list or a favorite
	const forSaving = $derived(
		!!authDialog.redirectTo && /\/rank|^\/quick/.test(authDialog.redirectTo)
	);
	const title = $derived(
		`${login ? "Log in" : "Create an account"}${
			forSaving
				? " to save it"
				: authDialog.reason === "favorite"
					? " to save favorites"
					: authDialog.reason === "report"
						? " to report it"
						: " to continue"
		}`
	);
	const subtitle = $derived(
		forSaving
			? "Get a link you can share."
			: authDialog.reason === "favorite"
				? "Keep the templates you like in one place."
				: authDialog.reason === "report"
					? "Only admins see reports, never who made them."
					: ""
	);

	$effect(() => {
		if (authDialog.open && dialog && !dialog.open) {
			error = null;
			checkEmail = false;
			rendered = true;
			dialog.showModal();
			if (!providersLoaded) {
				providersLoaded = true;
				fetch("/auth/providers")
					.then((r) => (r.ok ? r.json() : []))
					.then((p: string[]) => (providers = p))
					.catch(() => {});
			}
		} else if (!authDialog.open && dialog?.open) dialog.close();
	});

	function switchMode() {
		authDialog.mode = login ? "signup" : "login";
		error = null;
	}
</script>

<dialog
	bind:this={dialog}
	class="auth-dialog"
	aria-labelledby="auth-dialog-title"
	onclose={() => (authDialog.open = false)}
	onclick={(e) => e.target === dialog && dialog?.close()}
>
	{#if rendered}
		<div class="inner">
			<div class="head">
				<div>
					<h2 id="auth-dialog-title">{title}</h2>
					{#if subtitle}<p class="muted">{subtitle}</p>{/if}
				</div>
				<button
					type="button"
					class="close"
					aria-label="Close"
					onclick={() => dialog?.close()}><X size={18} /></button
				>
			</div>

			{#if forSaving && authPreview.items.length}
				<div class="kept">
					<span class="strip" aria-hidden="true">
						{#each authPreview.items as item, i (i)}
							<span class="thumb"
								>{#if item.src}<img src={item.src} alt="" />{:else}<span
										class="text">{item.label}</span
									>{/if}</span
							>
						{/each}
					</span>
					<span class="muted"
						>Your {authPreview.noun ?? "ranking"} is kept while you {login
							? "log in"
							: "sign up"}.</span
					>
				</div>
			{/if}

			{#if checkEmail}
				<p class="form-success">
					Almost there! We sent a confirmation link to <strong>{email}</strong>.
					Click it to finish signing up.{#if forSaving}
						Your {authPreview.noun ?? "ranking"} is saved once you’re back.{/if}
				</p>
				<p class="muted">
					Can’t find it? It can take a minute to arrive, so check your spam
					folder too.
				</p>
			{:else}
				<OAuthButtons {providers} redirectTo={authDialog.redirectTo} />

				{#key authDialog.mode}
					<form
						class="form"
						method="POST"
						action="/{login ? 'login' : 'signup'}{query}"
						use:enhance={() => {
							submitting = true;
							error = null;
							return async ({ result }) => {
								submitting = false;
								if (result.type === "redirect") {
									dialog?.close();
									await goto(result.location, { invalidateAll: true });
								} else if (
									result.type === "success" &&
									result.data?.checkEmail
								) {
									checkEmail = true;
								} else {
									error =
										result.type === "failure" &&
										typeof result.data?.error === "string"
											? result.data.error
											: "Something went wrong. Please try again.";
									turnstile?.reset();
								}
							};
						}}
					>
						{#if !login}
							<div class="field">
								<label for="auth-username">Username</label>
								<input
									id="auth-username"
									name="username"
									type="text"
									autocomplete="nickname"
									placeholder="e.g. pizzalover"
									required
									minlength="3"
									maxlength="30"
									pattern="[a-zA-Z0-9_]+"
									bind:value={username}
								/>
							</div>
						{/if}
						<div class="field">
							<label for="auth-email">Email</label>
							<input
								id="auth-email"
								name="email"
								type="email"
								autocomplete="username"
								placeholder="you@example.com"
								required
								bind:value={email}
							/>
						</div>
						<div class="field">
							<div class="label-row">
								<label for="auth-password">Password</label>
								{#if login}<a class="small-link" href="/forgot-password"
										>Forgot password?</a
									>{/if}
							</div>
							<input
								id="auth-password"
								name="password"
								type="password"
								autocomplete={login ? "current-password" : "new-password"}
								required
								minlength={login ? undefined : MIN_PASSWORD_LENGTH}
							/>
							{#if !login}<small
									>At least {MIN_PASSWORD_LENGTH} characters.</small
								>{/if}
						</div>

						<Turnstile bind:this={turnstile} bind:token={captchaToken} />

						{#if error}<p class="form-error" role="alert">{error}</p>{/if}

						<button
							class="btn submit"
							type="submit"
							disabled={submitting || (captchaEnabled && !captchaToken)}
						>
							{submitting
								? login
									? "Logging in…"
									: "Creating account…"
								: login
									? "Log in"
									: "Create account"}
						</button>
						{#if !login}
							<p class="muted small">
								By signing up (also with Google or Discord) you agree to us
								storing your email, username and what you create, as described
								in the <a href="/privacy">privacy page</a>.
							</p>
						{/if}
						<p class="muted switch">
							{login ? "New here?" : "Already have an account?"}
							<button type="button" class="link-button" onclick={switchMode}
								>{login ? "Create an account" : "Log in"}</button
							>
						</p>
					</form>
				{/key}
			{/if}
		</div>
	{/if}
</dialog>

<style>
	.auth-dialog {
		width: min(496px, calc(100vw - 32px));
		max-height: calc(100vh - 32px);
		padding: 0;
		border: none;
		border-radius: 20px;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
		overflow-y: auto;
	}
	.auth-dialog::backdrop {
		background: rgba(0, 0, 0, 0.6);
	}
	.inner {
		display: grid;
		gap: 16px;
		padding: 28px;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12px;
	}
	h2 {
		margin: 0;
		font-size: 1.625rem;
	}
	.head p {
		margin: 6px 0 0;
	}
	.close {
		flex: none;
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		padding: 0;
		border: none;
		border-radius: 999px;
		background: var(--surface-2);
		color: var(--ink);
		cursor: pointer;
	}
	.close:hover {
		background: var(--surface-3);
	}
	.kept {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px;
		border-radius: 12px;
		background: var(--surface-deep);
		font-size: 0.8125rem;
	}
	.strip {
		flex: none;
		display: flex;
		gap: 4px;
	}
	.thumb {
		position: relative;
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 6px;
		overflow: hidden;
		background: var(--badge);
	}
	.thumb img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.thumb .text {
		padding: 2px;
		font-size: 0.5rem;
		font-weight: 700;
		text-align: center;
		overflow: hidden;
	}
	.form {
		max-width: none;
		margin: 0;
	}
	.label-row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
	}
	.small-link {
		font-size: 0.875rem;
	}
	.form-error {
		margin: 0;
	}
	.submit {
		width: 100%;
	}
	.small {
		margin: 0;
		font-size: 0.8125rem;
	}
	.switch {
		margin: 0;
		text-align: center;
	}
	.switch .link-button {
		color: var(--ink);
		font-weight: 700;
		text-decoration: underline;
	}
	@media (max-width: 560px) {
		.inner {
			padding: 16px 16px 24px;
		}
		h2 {
			font-size: 1.375rem;
		}
		.strip .thumb:nth-child(n + 4) {
			display: none;
		}
	}
</style>
