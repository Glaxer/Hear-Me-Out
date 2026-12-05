<script lang="ts">
	import TemplateForm from "$lib/components/TemplateForm.svelte";
	import { fromTemplateItem } from "$lib/items";
	import type { PageData } from "./$types";

	// Errors from saving are shown as toasts by the form itself
	let { data }: { data: PageData } = $props();
</script>

<svelte:head
	><title>Edit: {data.template.title} · Hear Me Out</title></svelte:head
>

<header class="band band-top page-head">
	<div>
		<p class="muted back">
			<a href="/templates/{data.template.id}">← {data.template.title}</a>
		</p>
		<h1>Edit template</h1>
		{#if data.template.format === "tier_list"}
			<p class="muted intro">
				New items show up as unranked in rankings people have already made.
				Removing an item also removes it from those rankings.
			</p>
		{/if}
	</div>
</header>

{#if data.user}
	<TemplateForm
		userId={data.user.id}
		initial={{
			title: data.template.title,
			description: data.template.description,
			category: data.template.category,
			visibility: data.template.visibility,
			format: data.template.format ?? "tier_list",
			bracketOrder: data.template.bracket_order ?? "shuffled",
			tiers: data.template.default_tiers,
			items: data.items.map(fromTemplateItem)
		}}
		submitLabel="Save changes"
		formatLocked
		itemsLocked={data.itemsLocked}
		cancelHref="/templates/{data.template.id}"
	/>
{/if}
