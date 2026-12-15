<script lang="ts">
	import EyeOff from "@lucide/svelte/icons/eye-off";

	/** The label of the row for items someone can't rank: dashed and grey, so it doesn't read as a tier. */
	let { label, compact = false }: { label: string; compact?: boolean } =
		$props();
</script>

<div class="unrankable-label" class:compact title={label}>
	<EyeOff size={compact ? 12 : 18} aria-hidden="true" />
	<span>{label}</span>
</div>

<style>
	.unrankable-label {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		min-width: 0;
		padding: 6px 4px;
		border: 2px dashed var(--surface-3);
		border-radius: var(--radius-small);
		color: var(--ink-soft);
		font-size: 0.8125rem;
		font-weight: 700;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
	}
	.compact {
		gap: 1px;
		padding: 2px;
		border-width: 1px;
		font-size: 0.5625rem;
	}
	@media (max-width: 560px) {
		.unrankable-label {
			font-size: 0.6875rem;
		}
	}
</style>
