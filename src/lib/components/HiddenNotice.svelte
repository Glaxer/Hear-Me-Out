<script lang="ts">
	import Flag from "@lucide/svelte/icons/flag";

	let { noun }: { noun: string } = $props();
</script>

<div class="hidden-notice" role="status">
	<Flag size={19} aria-hidden="true" />
	<div>
		<strong>Hidden while it’s being looked at</strong>
		<span
			>A few people reported this {noun}, so only you can see it for now. An
			admin will check it and either bring it back or keep it hidden.</span
		>
	</div>
</div>

<style>
	.hidden-notice {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		margin: 0 0 20px;
		padding: 14px 16px;
		border-radius: var(--radius);
		border: 2px solid rgb(242 162 154 / 0.5);
		background: rgb(242 162 154 / 0.08);
		color: var(--danger);
		font-size: 0.875rem;
		line-height: 1.5;
	}
	.hidden-notice :global(svg) {
		flex: none;
		margin-top: 2px;
	}
	div {
		display: grid;
	}
	strong {
		font-size: 0.9375rem;
	}
	span {
		color: #c9c9cf;
	}
</style>
