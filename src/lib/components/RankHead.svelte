<script lang="ts">
	import type { Snippet } from "svelte";
	import ExportImage from "./ExportImage.svelte";
	import type { ShareTarget } from "$lib/exportImage";
	import type { ListVisibility } from "$lib/types";
	import { LIST_VISIBILITY } from "$lib/visibility";

	/**
	 * The header band of a ranking page: the ranking's title as a big editable line and who can
	 * see it under it. The fields belong to the form with `formId` (form="…").
	 */
	let {
		back,
		formId,
		title = $bindable(""),
		visibility = $bindable("public"),
		intro = null,
		share = null,
		side
	}: {
		back: { href: string; label: string };
		formId: string;
		title?: string;
		visibility?: ListVisibility;
		intro?: string | null;
		/** Shows "Share" in the header (beside who can see it; on phones, beside the back link). */
		share?: ShareTarget | null;
		side?: Snippet;
	} = $props();
</script>

<header class="band band-top page-head rank-head">
	<div class="head-main">
		<p class="muted back"><a href={back.href}>← {back.label}</a></p>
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
		{#if share}<div class="share">
				<ExportImage options={share.options} noLinkHint={share.noLinkHint} />
			</div>{/if}
		{#if intro}<p class="muted intro">{intro}</p>{/if}
	</div>
	{#if side}<div class="head-side">{@render side()}</div>{/if}
</header>

<style>
	.rank-head {
		align-items: flex-end;
	}
	.head-main {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 10px;
		flex: 1 1 420px;
		min-width: 0;
	}
	.head-main > :not(.share) {
		grid-column: 1 / -1;
	}
	.head-main .visibility {
		grid-column: 1;
		grid-row: 3;
	}
	.share {
		grid-column: 2;
		grid-row: 3;
		align-self: center;
	}
	.head-main .back {
		margin: 0;
	}
	.title-input {
		width: 100%;
		min-height: 0;
		padding: 2px 0 6px;
		border: none;
		border-bottom: 2px dashed var(--surface-3);
		border-radius: 0;
		background: none;
		font-family: var(--font-display);
		font-size: clamp(1.75rem, 4.5vw, 2.75rem);
		font-weight: 800;
		line-height: 1.1;
		resize: none;
		field-sizing: content;
	}
	.title-input:focus {
		outline: none;
		border-bottom-color: var(--accent);
	}
	.title-input::placeholder {
		color: var(--ink-faint);
	}
	.visibility {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.visibility label {
		color: var(--ink-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.visibility select {
		width: auto;
		min-height: 36px;
		font-size: 0.875rem;
	}
	.head-side {
		display: flex;
		align-items: flex-end;
		gap: 12px;
		flex-wrap: wrap;
	}
	@media (max-width: 560px) {
		.head-main .back {
			grid-column: 1;
			grid-row: 1;
			align-self: center;
		}
		.share {
			grid-row: 1;
		}
		.head-main .visibility {
			grid-column: 1 / -1;
		}
		.visibility {
			display: grid;
			gap: 6px;
		}
		.visibility select {
			width: 100%;
			min-height: 44px;
			font-size: 1rem;
		}
	}
</style>
