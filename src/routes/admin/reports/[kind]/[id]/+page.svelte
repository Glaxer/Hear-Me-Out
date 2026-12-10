<script lang="ts">
	import ArrowLeft from "@lucide/svelte/icons/arrow-left";
	import AdminReportList from "$lib/components/AdminReportList.svelte";
	import AdminReportPanel from "$lib/components/AdminReportPanel.svelte";

	let { data } = $props();
</script>

<div class="split">
	<div class="list">
		<AdminReportList
			reports={data.reports}
			selected="{data.report.kind}/{data.report.id}"
		/>
	</div>
	<div class="detail">
		<a class="back" href="/admin/reports"
			><ArrowLeft size={16} aria-hidden="true" />All reports</a
		>
		{#key data.report.kind + data.report.id}
			<AdminReportPanel report={data.report} />
		{/key}
	</div>
</div>

<style>
	.split {
		display: grid;
		grid-template-columns: minmax(0, 380px) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.detail {
		margin-top: 52px;
		padding: 20px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.back {
		display: none;
		align-items: center;
		gap: 6px;
		margin-bottom: 14px;
		color: var(--ink-soft);
		font-size: 0.875rem;
		text-decoration: none;
	}
	@media (max-width: 860px) {
		.split {
			grid-template-columns: 1fr;
		}
		.list {
			display: none;
		}
		.detail {
			margin-top: 0;
			padding: 0;
			border: none;
			background: none;
		}
		.back {
			display: inline-flex;
		}
	}
</style>
