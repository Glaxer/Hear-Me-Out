<script lang="ts">
	import Search from "@lucide/svelte/icons/search";
	import { adminFilters } from "$lib/adminFilters.svelte";

	const FILTERS = [
		{ value: "all", label: "All" },
		{ value: "week", label: "Active this week" },
		{ value: "suspended", label: "Suspended" },
		{ value: "flagged", label: "Flagged names" },
		{ value: "duplicates", label: "Duplicate templates" }
	] as const;
</script>

<div class="list-tools">
	<label class="search">
		<Search size={16} aria-hidden="true" />
		<input
			type="search"
			placeholder="Search username or email"
			aria-label="Search username or email"
			bind:value={adminFilters.query}
		/>
	</label>
	<div class="filters" role="group" aria-label="Show">
		{#each FILTERS as f (f.value)}
			<button
				type="button"
				class="filter"
				aria-pressed={adminFilters.show === f.value}
				onclick={() => (adminFilters.show = f.value)}>{f.label}</button
			>
		{/each}
	</div>
</div>

<style>
	.list-tools {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px 16px;
		flex-wrap: wrap;
		margin-bottom: 16px;
	}
	.search {
		display: flex;
		align-items: center;
		gap: 8px;
		width: min(340px, 100%);
		height: 42px;
		padding: 0 12px;
		border: 1px solid var(--line);
		border-radius: var(--radius-small);
		background: var(--surface);
		color: var(--ink-soft);
	}
	.search input {
		flex: 1;
		min-width: 0;
		height: 100%;
		border: none;
		background: transparent;
		color: var(--ink);
		font: inherit;
		outline: none;
	}
	.search:focus-within {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.filters {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}
	.filter {
		min-height: 36px;
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: transparent;
		color: var(--ink);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
	}
	.filter[aria-pressed="true"] {
		border-color: var(--accent);
		background: rgb(240 93 94 / 0.12);
	}
</style>
