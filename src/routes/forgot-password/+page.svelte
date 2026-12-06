<script lang="ts">
	import AuthLayout from "$lib/components/AuthLayout.svelte";
	import { toastFormError } from "$lib/formErrors.svelte";
	import { page } from "$app/state";
	import Turnstile, { captchaEnabled } from "$lib/components/Turnstile.svelte";
	import type { ActionData } from "./$types";

	let { form }: { form: ActionData } = $props();
	// Errors from submitting are shown as toasts, wherever the page is scrolled to
	toastFormError(() => form);
	let submitting = $state(false);
	let captchaToken = $state<string | null>(null);
	// Bound (not just value=…) so re-rendering on submit can't wipe what was typed
	// svelte-ignore state_referenced_locally
	let email = $state(form?.email ?? "");
</script>

<svelte:head><title>Forgot password · Hear Me Out</title></svelte:head>

<AuthLayout>
	<div class="auth">
		<h1>Forgot your password?</h1>

		{#if form?.sent}
			<p class="form-success" role="status">
				If <strong>{form.email}</strong> has an account, we’ve sent it a link to choose
				a new password. It can take a minute to arrive, so check your spam folder
				too.
			</p>
			<p class="muted"><a href="/login">Back to log in</a></p>
		{:else}
			<p class="muted">
				Enter the email you signed up with, and we’ll send you a link to choose
				a new one.
			</p>
			{#if page.url.searchParams.has("expired")}
				<p class="form-error">
					That reset link has expired or was already used. Request a new one
					below.
				</p>
			{/if}

			<form class="form" method="POST" onsubmit={() => (submitting = true)}>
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

				<Turnstile bind:token={captchaToken} />

				<button
					class="btn"
					type="submit"
					disabled={submitting || (captchaEnabled && !captchaToken)}
				>
					{submitting ? "Sending…" : "Send reset link"}
				</button>
				<p class="muted"><a href="/login">Back to log in</a></p>
			</form>
		{/if}
	</div>
</AuthLayout>

<style>
	.auth {
		max-width: 420px;
		margin: 0 auto;
	}
</style>
