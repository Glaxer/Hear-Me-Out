<script lang="ts">
	import { page } from "$app/state";
</script>

<svelte:head><title>{page.status} · Hear Me Out</title></svelte:head>

<div class="error-page">
	<span class="bars" aria-hidden="true"
		><span></span><span></span><span></span></span
	>
	<p class="code">{page.status}</p>
	<h1>
		{page.status === 404
			? "This page didn’t make the list"
			: (page.error?.message ?? "Something went wrong")}
	</h1>
	{#if page.status === 404}
		<p class="muted">
			It may have been deleted, made private, or the link has a typo.
		</p>
	{/if}
	<p class="row actions">
		<a class="btn" href="/">Back to the start</a>
		<a class="btn btn-secondary" href="/templates">Browse templates</a>
	</p>
</div>

<style>
	.error-page {
		display: grid;
		justify-items: center;
		gap: 16px;
		padding: 64px 0;
		text-align: center;
	}
	.bars {
		display: grid;
		gap: 8px;
		justify-items: start;
		opacity: 0.35;
	}
	.bars span {
		height: 28px;
		border-radius: 6px;
	}
	.bars span:nth-child(1) {
		width: 200px;
		background: var(--tier-s);
	}
	.bars span:nth-child(2) {
		width: 150px;
		background: var(--tier-a);
	}
	.bars span:nth-child(3) {
		width: 100px;
		background: var(--tier-b);
	}
	.code {
		margin: 0;
		font-family: var(--font-display);
		font-weight: 800;
		font-size: clamp(6rem, 15vw, 8.75rem);
		line-height: 0.9;
		color: var(--accent);
	}
	h1 {
		margin: 0;
		font-size: clamp(1.625rem, 4vw, 2.125rem);
	}
	.muted {
		margin: 0;
		max-width: 380px;
	}
	.actions {
		justify-content: center;
		margin: 0;
	}
</style>
