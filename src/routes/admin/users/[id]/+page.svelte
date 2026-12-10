<script lang="ts">
	import ArrowLeft from "@lucide/svelte/icons/arrow-left";
	import AdminUserList from "$lib/components/AdminUserList.svelte";
	import AdminUserTools from "$lib/components/AdminUserTools.svelte";
	import AdminUserPanel from "$lib/components/AdminUserPanel.svelte";

	let { data } = $props();
</script>

<!-- Desktop: the list stays beside the user. Phones: the user gets the whole page. -->
<div class="tools"><AdminUserTools /></div>
<div class="split">
	<div class="list">
		<AdminUserList users={data.users} selectedId={data.target.id} />
	</div>
	<div class="detail">
		<a class="back" href="/admin"
			><ArrowLeft size={16} aria-hidden="true" />All users</a
		>
		{#key data.target.id}
			<AdminUserPanel user={data.target} me={data.me} />
		{/key}
	</div>
</div>

<style>
	.split {
		display: grid;
		grid-template-columns: minmax(0, 360px) minmax(0, 1fr);
		gap: 20px;
		align-items: start;
	}
	.detail {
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
		.list,
		.tools {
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
