<script lang="ts">
	import AuthLayout from "$lib/components/AuthLayout.svelte";
	import { toastFormError } from "$lib/formErrors.svelte";
	import OAuthButtons from "$lib/components/OAuthButtons.svelte";
	import Turnstile, { captchaEnabled } from "$lib/components/Turnstile.svelte";
	import { page } from "$app/state";
	import type { ActionData, PageData } from "./$types";

	let { data, form }: { data: PageData; form: ActionData } = $props();
	// Errors from submitting are shown as toasts, wherever the page is scrolled to
	toastFormError(() => form);
	let submitting = $state(false);
	let captchaToken = $state<string | null>(null);
	let turnstile = $state<Turnstile>();
	// Bound (not just value=…) so re-rendering on submit can't wipe what was typed
	// svelte-ignore state_referenced_locally
	let email = $state(form?.email ?? "");

	const redirectTo = $derived(page.url.searchParams.get("redirectTo"));
	const action = $derived(
		redirectTo ? `?redirectTo=${encodeURIComponent(redirectTo)}` : ""
	);
</script>

<svelte:head><title>Log in · Hear Me Out</title></svelte:head>

<AuthLayout>
	<div class="auth">
		<h1>Log in</h1>
		{#if redirectTo?.includes("/rank")}
			<p class="muted">
				Log in to save your ranking. Don’t worry, it’s kept while you do.
			</p>
		{:else if redirectTo}
			<p class="muted">Log in to continue.</p>
		{:else}
			<p class="muted">Welcome back.</p>
		{/if}
		{#if page.url.searchParams.has("confirmError")}
			<p class="form-error">
				That confirmation link didn’t work or has expired. Try logging in, or
				sign up again.
			</p>
		{/if}
		{#if page.url.searchParams.has("oauthError")}
			<p class="form-error">
				That didn’t work, or the login was cancelled. Please try again.
			</p>
		{/if}

		<OAuthButtons providers={data.providers} {redirectTo} />

		<form
			class="form"
			method="POST"
			{action}
			onsubmit={() => (submitting = true)}
		>
			<div class="field">
				<label for="email">Email</label>
				<input
					id="email"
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
					<label for="password">Password</label>
					<a class="small-link" href="/forgot-password">Forgot password?</a>
				</div>
				<input
					id="password"
					name="password"
					type="password"
					autocomplete="current-password"
					required
				/>
			</div>

			<Turnstile bind:this={turnstile} bind:token={captchaToken} />

			<button
				class="btn"
				type="submit"
				disabled={submitting || (captchaEnabled && !captchaToken)}
			>
				{submitting ? "Logging in…" : "Log in"}
			</button>
			<p class="muted">
				New here? <a href="/signup{action}">Create an account</a>
			</p>
		</form>
	</div>
</AuthLayout>

<style>
	.auth {
		max-width: 420px;
		margin: 0 auto;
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
</style>
