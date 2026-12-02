<script lang="ts">
	import { avatarUrl } from "$lib/images";

	let {
		name,
		path = null,
		size = 36
	}: {
		name: string | null | undefined;
		path?: string | null;
		size?: number;
	} = $props();

	const src = $derived(avatarUrl(path));
	const initials = $derived((name ?? "?").slice(0, 2).toUpperCase());
	// A picture that fails to load (deleted file) falls back to the initials
	let broken = $state(false);
	$effect(() => {
		void src;
		broken = false;
	});
</script>

<span
	class="avatar-pic"
	style:--size="{size}px"
	style:font-size="{Math.round(size * 0.38)}px"
	aria-hidden="true"
>
	{#if src && !broken}
		<img
			{src}
			alt=""
			width={size}
			height={size}
			loading="lazy"
			decoding="async"
			onerror={() => (broken = true)}
		/>
	{:else}
		{initials}
	{/if}
</span>

<style>
	.avatar-pic {
		width: var(--size);
		height: var(--size);
		border-radius: 50%;
		display: inline-grid;
		place-items: center;
		flex: none;
		overflow: hidden;
		background: var(--tier-s);
		color: #111;
		font-family: var(--font-display);
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1;
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
</style>
