<script lang="ts">
	import Mail from "@lucide/svelte/icons/mail";

	/** The logo of a way to log in, on a small rounded square. */
	let { provider, size = 36 }: { provider: string; size?: number } = $props();
</script>

<span class="provider {provider}" style:--size="{size}px" aria-hidden="true">
	{#if provider === "google"}
		<span class="g">G</span>
	{:else if provider === "discord"}
		<svg viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55}
			><path
				fill="currentColor"
				d="M19 5.5A16 16 0 0 0 15 4l-.5 1a15 15 0 0 0-5 0L9 4a16 16 0 0 0-4 1.5C2.5 9.3 2 13 2.2 16.6A16 16 0 0 0 7 19l1-1.6a10 10 0 0 1-1.6-.8l.4-.3a11 11 0 0 0 10.4 0l.4.3-1.6.8 1 1.6a16 16 0 0 0 4.8-2.4c.3-4.2-.6-7.9-2.8-11.1zM9 14.3c-.9 0-1.7-.9-1.7-1.9s.7-1.9 1.7-1.9 1.7.9 1.7 1.9-.8 1.9-1.7 1.9zm6 0c-.9 0-1.7-.9-1.7-1.9s.7-1.9 1.7-1.9 1.7.9 1.7 1.9-.8 1.9-1.7 1.9z"
			/></svg
		>
	{:else}
		<Mail size={size * 0.5} />
	{/if}
</span>

<style>
	.provider {
		flex: none;
		display: grid;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border-radius: calc(var(--size) * 0.28);
		background: var(--line);
		color: var(--ink);
	}
	.google {
		background: #fff;
		color: #4285f4;
	}
	.g {
		font-weight: 800;
		font-size: calc(var(--size) * 0.47);
		line-height: 1;
	}
	.discord {
		background: #5865f2;
		color: #fff;
	}
</style>
