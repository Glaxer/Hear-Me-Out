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
	let username = $state(form?.username ?? "");
	// svelte-ignore state_referenced_locally
	let email = $state(form?.email ?? "");

	// Where to go after signing up, e.g. back to a ranking that's waiting to be saved
	const redirectTo = $derived(page.url.searchParams.get("redirectTo"));
	const action = $derived(
		redirectTo ? `?redirectTo=${encodeURIComponent(redirectTo)}` : ""
	);
</script>

<svelte:head><title>Sign up · Hear Me Out</title></svelte:head>

<AuthLayout>
	<div class="auth">
		<h1>Create an account</h1>
		{#if redirectTo?.includes("/rank")}
			<p class="muted">
				Sign up to save your ranking. Don’t worry, it’s kept while you do.
			</p>
		{:else if redirectTo}
			<p class="muted">Sign up to continue.</p>
		{:else}
			<p class="muted">Save your rankings and make templates.</p>
		{/if}

		{#if form?.checkEmail}
			<p class="form-success">
				Almost there! We sent a confirmation link to <strong
					>{form.email}</strong
				>. Click it to finish signing up. You’ll be logged in straight away.
			</p>
			<p class="muted">
				Can’t find it? It can take a minute to arrive, so check your spam folder
				too.
			</p>
		{:else}
			<OAuthButtons providers={data.providers} {redirectTo} />
			<form
				class="form"
				method="POST"
				{action}
				onsubmit={() => (submitting = true)}
			>
				<div class="field">
					<label for="username">Username</label>
					<input
						id="username"
						name="username"
						type="text"
						autocomplete="nickname"
						required
						minlength="3"
						maxlength="30"
						pattern="[a-zA-Z0-9_]+"
						placeholder="e.g. pizzalover"
						bind:value={username}
					/>
					<small
						>Shown on your tier lists. Letters, numbers and underscores.</small
					>
				</div>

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
					<label for="password">Password</label>
					<input
						id="password"
						name="password"
						type="password"
						autocomplete="new-password"
						required
						minlength="8"
					/>
					<small>At least 8 characters.</small>
				</div>

				<Turnstile bind:this={turnstile} bind:token={captchaToken} />

				<button
					class="btn"
					type="submit"
					disabled={submitting || (captchaEnabled && !captchaToken)}
				>
					{submitting ? "Creating account…" : "Create account"}
				</button>
				<p class="muted small">
					By signing up (also with Google or Discord) you agree to us storing
					your email, username and what you create, as described in the <a
						href="/privacy">privacy page</a
					>.
				</p>
				<p class="muted">
					Already have an account? <a href="/login{action}">Log in</a>
				</p>
			</form>
		{/if}
	</div>
</AuthLayout>

<style>
	.auth {
		max-width: 420px;
		margin: 0 auto;
	}
	.small {
		font-size: 0.875rem;
		margin: 0;
	}
</style>
