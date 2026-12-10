<script lang="ts">
	import { page } from "$app/state";

	let { data, children } = $props();
	const onReports = $derived(page.url.pathname.startsWith("/admin/reports"));
	const openReports = $derived(data.reports.filter((r) => r.open > 0).length);
</script>

<svelte:head>
	<title>Admin · Hear Me Out</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<h1 class="admin-title">Admin</h1>
<nav class="admin-tabs" aria-label="Admin">
	<a href="/admin" aria-current={onReports ? undefined : "page"}
		>Users <span class="muted">({data.users.length})</span></a
	>
	<a href="/admin/reports" aria-current={onReports ? "page" : undefined}
		>Reports{#if openReports}{" "}<span class="badge">({openReports})</span
			>{/if}</a
	>
</nav>

{@render children()}

<style>
	.admin-title {
		margin: 0 0 14px;
		font-size: 2.5rem;
	}
	.admin-tabs {
		display: flex;
		gap: 22px;
		margin-bottom: 20px;
		border-bottom: 1px solid var(--line);
	}
	.admin-tabs a {
		padding: 8px 2px;
		margin-bottom: -1px;
		color: var(--ink-soft);
		font-weight: 500;
		text-decoration: none;
		border-bottom: 2px solid transparent;
	}
	.admin-tabs a[aria-current="page"] {
		color: var(--ink);
		font-weight: 700;
		border-bottom-color: var(--accent);
	}
	.badge {
		color: var(--accent);
		font-weight: 700;
	}
	@media (max-width: 560px) {
		.admin-title {
			font-size: 1.875rem;
		}
	}
</style>
