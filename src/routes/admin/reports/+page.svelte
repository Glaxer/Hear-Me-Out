<script lang="ts">
	import AdminReportList from "$lib/components/AdminReportList.svelte";

	let { data } = $props();
</script>

<div class="split">
	<div class="list"><AdminReportList reports={data.reports} /></div>
	<div class="empty muted">Pick a report to look at it.</div>
</div>

<style>
	.split {
		display: grid;
		grid-template-columns: minmax(0, 380px) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.empty {
		margin-top: 52px;
		padding: 48px 24px;
		border: 2px dashed var(--line);
		border-radius: var(--radius);
		text-align: center;
	}
	@media (max-width: 860px) {
		.split {
			grid-template-columns: 1fr;
		}
		.empty {
			display: none;
		}
	}
</style>
