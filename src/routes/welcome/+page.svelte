<script lang="ts">
	import AuthLayout from "$lib/components/AuthLayout.svelte";
	import { toastFormError } from "$lib/formErrors.svelte";
	import { enhance } from "$app/forms";
	import { page } from "$app/state";
	import type { ActionData, PageData } from "./$types";

	let { data, form }: { data: PageData; form: ActionData } = $props();
	// Errors from submitting are shown as toasts, wherever the page is scrolled to
	toastFormError(() => form);
	let submitting = $state(false);

	// Keep ?next=… so the form sends them back to what they were doing
	const action = $derived(page.url.search);
</script>

<svelte:head><title>Pick a username · Hear Me Out</title></svelte:head>

<AuthLayout>
	<div class="auth">
		<h1>Welcome to Hear Me Out!</h1>
		<p class="muted">
			One last thing: pick the username people will see on your tier lists. You
			can change it later in settings.
		</p>

		<form
			class="form"
			method="POST"
			{action}
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					await update({ reset: false });
					submitting = false;
				};
			}}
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
					value={form?.username ?? data.suggestion}
				/>
				<small>Letters, numbers and underscores.</small>
			</div>

			<button class="btn" type="submit" disabled={submitting}>
				{submitting ? "Saving…" : "Continue"}
			</button>
		</form>
	</div>
</AuthLayout>

<style>
	.auth {
		max-width: 420px;
		margin: 0 auto;
	}
</style>
