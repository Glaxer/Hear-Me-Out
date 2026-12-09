<script lang="ts">
	import BracketForm from "$lib/components/BracketForm.svelte";
	import ListForm from "$lib/components/ListForm.svelte";
	import BlindView from "$lib/components/BlindView.svelte";
	import KothView from "$lib/components/KothView.svelte";
	import { savedRun } from "$lib/koth";
	import { enhance } from "$app/forms";
	import { toastFailure } from "$lib/formErrors.svelte";
	import { formatLabel, formatNoun } from "$lib/formats";
	import { imageUrl } from "$lib/images";
	import RankHead from "$lib/components/RankHead.svelte";
	import type { ListVisibility } from "$lib/types";
	import type { PageData } from "./$types";
	import { untrack } from "svelte";

	// Errors from saving are shown as toasts by the form itself
	let { data }: { data: PageData } = $props();
	let saving = $state(false);
	// Shown in the header, sent with the form (form="edit-form")
	let title = $state(untrack(() => data.list.title));
	let visibility = $state<ListVisibility>(untrack(() => data.list.visibility));
</script>

<svelte:head><title>Edit: {data.list.title} · Hear Me Out</title></svelte:head>

<RankHead
	back={{
		href: `/lists/${data.list.id}`,
		label: `Back to ${formatNoun(data.template.format)}`
	}}
	kicker={formatLabel(data.template.format)}
	cover={data.items.slice(0, 4).map((i) => imageUrl(i.image_path))}
	formId="edit-form"
	bind:title
	bind:visibility
	intro={data.template.format === "blind"
		? "The ranking itself is locked, that’s the point of going in blind. You can change the title and who can see it."
		: data.template.format === "koth"
			? "You can change the title and who can see it."
			: null}
/>

{#if data.template.format === "bracket" && data.template.bracket_seed}
	<BracketForm
		items={data.items}
		seed={data.template.bracket_seed}
		picks={data.list.picks ?? null}
		bind:title
		bind:visibility
		id="edit-form"
		metaOutside
		submitLabel="Save changes"
		editing
	/>
{:else if data.template.format === "blind" || data.template.format === "koth"}
	<form
		class="meta"
		id="edit-form"
		method="POST"
		use:enhance={() => {
			saving = true;
			return async ({ result, update }) => {
				toastFailure(result);
				await update({ reset: false });
				saving = false;
			};
		}}
	>
		<button class="btn" type="submit" disabled={saving}
			>{saving ? "Saving…" : "Save changes"}</button
		>
	</form>
	{#if data.template.format === "koth"}
		{@const run = savedRun(data.list)}
		{#if run}<div class="koth-view">
				<KothView {run} items={data.items} />
			</div>{/if}
	{:else}
		<BlindView slots={data.list.picks ?? []} items={data.items} />
	{/if}
{:else}
	<ListForm
		items={data.items}
		tiers={data.list.tiers}
		placements={data.list.placements}
		bind:title
		bind:visibility
		id="edit-form"
		metaOutside
		submitLabel="Save changes"
	/>
{/if}

<style>
	.meta {
		display: flex;
		justify-content: flex-end;
		margin: 0 0 24px;
	}
	.koth-view {
		display: flex;
		justify-content: center;
	}
</style>
