<script lang="ts">
	import AdminUserList from "$lib/components/AdminUserList.svelte";
	import AdminUserTools from "$lib/components/AdminUserTools.svelte";

	let { data } = $props();
</script>

<div class="tools"><AdminUserTools /></div>
<div class="split">
	<div class="list"><AdminUserList users={data.users} /></div>
	<div class="empty muted">Pick a user to see their details.</div>
</div>

<style>
	.split {
		display: grid;
		grid-template-columns: minmax(0, 360px) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.empty {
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
