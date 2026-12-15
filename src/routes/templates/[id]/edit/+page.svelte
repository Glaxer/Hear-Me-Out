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
			unrankableLabel: data.template.unrankable_label,
			items: data.items.map(fromTemplateItem)
		}}
		submitLabel="Save changes"
		formatLocked
		itemsLocked={data.itemsLocked}
		cancelHref="/templates/{data.template.id}"
		kicker="Edit template"
		back={{
			href: `/templates/${data.template.id}`,
			label: data.template.title
		}}
		note={data.template.format === "tier_list"
			? "New items show up as unranked in rankings people have already made. Removing an item also removes it from those rankings."
			: ""}
	/>
{/if}
