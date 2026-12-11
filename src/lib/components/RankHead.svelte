<script lang="ts">
	import type { Snippet } from "svelte";
	import ExportImage from "./ExportImage.svelte";
	import HeadBand from "./HeadBand.svelte";
	import type { ShareTarget } from "$lib/exportImage";
	import type { ListVisibility } from "$lib/types";
	import { LIST_VISIBILITY } from "$lib/visibility";

	/**
	 * The header of a ranking page: the ranking's title as a big editable line and who can
	 * see it under it. The fields belong to the form with `formId` (form="…").
	 */
	let {
		back,
		kicker,
		cover,
		formId,
		title = $bindable(""),
		visibility = $bindable("public"),
		intro = null,
		share = null,
		compact = false,
		side
	}: {
		back: { href: string; label: string };
		kicker: string;
		cover: (string | null)[];
		formId: string;
		title?: string;
		visibility?: ListVisibility;
		intro?: string | null;
		share?: ShareTarget | null;
		/** Phones: one slim line with the title, e.g. while swiping (see HeadBand). */
		compact?: boolean;
		side?: Snippet;
	} = $props();
</script>

<HeadBand
	{back}
	{kicker}
	{cover}
	compact={compact ? title.trim() || "Untitled" : null}
>
	<label class="visually-hidden" for="{formId}-title">Title</label>
	<!-- A textarea so long titles wrap on phones; it stays one line of text -->
	<textarea
		class="title-input"
		id="{formId}-title"
		form={formId}
		name="title"
		rows="1"
		required
		maxlength="100"
		placeholder="Name your ranking"
		bind:value={title}
		onkeydown={(e) => {
			if (e.key === "Enter") e.preventDefault();
		}}
		oninput={() => (title = title.replace(/\s*\n\s*/g, " "))}></textarea>
	<div class="visibility">
		<label for="{formId}-visibility">Who can see it?</label>
		<select
			id="{formId}-visibility"
			form={formId}
			name="visibility"
			bind:value={visibility}
		>
			{#each LIST_VISIBILITY as v (v.value)}<option value={v.value}
					>{v.label}</option
				>{/each}
		</select>
	</div>
	{#if intro}<p class="lead">{intro}</p>{/if}
	{#snippet actions()}
		{#if side}{@render side()}{/if}
		{#if share}<ExportImage
				options={share.options}
				noLinkHint={share.noLinkHint}
				extras={share.extras ?? []}
				save={share.save ?? null}
			/>{/if}
	{/snippet}
</HeadBand>
