<script lang="ts">
	import TemplateForm from "$lib/components/TemplateForm.svelte";
	import { imageUrl } from "$lib/images";
	import type { EditableItem } from "$lib/items";
	import { defaultTiers } from "$lib/tiers";
	import type { PageData } from "./$types";

	// Errors from saving are shown as toasts by the form itself
	let { data }: { data: PageData } = $props();

	const source = $derived(data.source?.template ?? null);

	/** Duplicating: the source's items as new items, still pointing at its pictures (copied on save). */
	const sourceItems = (): EditableItem[] =>
		(data.source?.items ?? []).map((item) => ({
			key: crypto.randomUUID(),
			id: null,
			label: item.label,
			imagePath: item.image_path,
			fullImagePath: item.full_image_path ?? null,
			blob: null,
			fullBlob: null,
			preview: imageUrl(item.image_path)
		}));

	const initial = $derived(
		source
			? {
					title: `${source.title} (copy)`.slice(0, 100),
					description: source.description ?? "",
					category: source.category,
					visibility: source.visibility,
					format: source.format ?? "tier_list",
					bracketOrder: source.bracket_order ?? "shuffled",
					tiers: source.default_tiers,
					unrankableLabel: source.unrankable_label,
					items: sourceItems()
				}
			: {
					title: "",
					description: "",
					category: "Food & Drink",
					visibility: "public" as const,
					format: "tier_list" as const,
					bracketOrder: "shuffled" as const,
					tiers: defaultTiers(),
					items: []
				}
	);
</script>

<svelte:head
	><title>{source ? "Duplicate template" : "New template"} · Hear Me Out</title
	></svelte:head
>

{#if data.user}
	{#key source?.id}
		<TemplateForm
			userId={data.user.id}
			{initial}
			submitLabel="Save template & start ranking"
			submitShort="Create template"
			kicker={source ? "Duplicate template" : "New template"}
			back={source
				? { href: `/templates/${source.id}`, label: source.title }
				: null}
			note={source
				? `A copy of “${source.title}” by ${source.profiles?.username ?? "someone"}. Nothing is saved until you press the button, and the original isn’t affected.`
				: "After you save it, you’ll make your own ranking and get a link to share. You can always add more items later."}
			cancelHref={source ? `/templates/${source.id}` : "/templates"}
		/>
	{/key}
{/if}
