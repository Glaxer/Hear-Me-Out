<script lang="ts">
	import { goto } from "$app/navigation";
	import { imageUrl } from "$lib/images";
	import { timeAgo } from "$lib/time";
	import type { OwnRanking } from "$lib/types";

	/**
	 * "You already have a run": asked before playing a blind ranking or king of the hill again,
	 * since the new one replaces the old one once it's locked in. Open it with `open()`.
	 */
	let {
		own,
		templateId,
		koth,
		onkeep
	}: {
		own: OwnRanking;
		templateId: string;
		koth: boolean;
		/** What "Keep my run" does besides closing (the rank page goes back to the template). */
		onkeep?: () => void;
	} = $props();

	let dialog = $state<HTMLDialogElement>();
	let keepButton = $state<HTMLButtonElement>();
	const titleId = $props.id();
	const noun = $derived(koth ? "run" : "ranking");

	export function open() {
		dialog?.showModal();
		// The safe choice gets focus, not the link to your run
		keepButton?.focus();
	}

	function keep() {
		dialog?.close();
		onkeep?.();
	}

	function playAgain() {
		dialog?.close();
		goto(`/templates/${templateId}/rank?again=1`);
	}
</script>

<dialog
	bind:this={dialog}
	class="replay-dialog"
	aria-labelledby={titleId}
	onclick={(e) => e.target === dialog && keep()}
	oncancel={(e) => {
		e.preventDefault();
		keep();
	}}
>
	<div class="inner">
		<h2 id={titleId}>You already have a {noun}</h2>
		<p class="muted">
			{koth ? "Playing" : "Trying it"} again replaces it when you lock in the new
			one. Leave halfway and your old {noun} stays.
		</p>
		<a class="current" href="/lists/{own.id}">
			{#if own.top?.image_path}
				<img src={imageUrl(own.top.image_path)} alt="" />
			{:else}
				<span class="no-picture" aria-hidden="true"></span>
			{/if}
			<span>
				<span class="when"
					>{koth ? "Your king" : "Your #1"} · {timeAgo(own.created_at)}</span
				>
				<strong>{own.top?.label ?? `Your ${noun}`}</strong>
			</span>
		</a>
		<div class="buttons">
			<button
				bind:this={keepButton}
				type="button"
				class="btn btn-secondary"
				onclick={keep}>Keep my {noun}</button
			>
			<button type="button" class="btn" onclick={playAgain}
				>{koth ? "Play again" : "Try it again"}</button
			>
		</div>
	</div>
</dialog>

<style>
	.replay-dialog {
		width: min(440px, calc(100vw - 32px));
		padding: 0;
		border: none;
		border-radius: 20px;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.replay-dialog::backdrop {
		background: rgba(0, 0, 0, 0.6);
	}
	.inner {
		display: grid;
		gap: 14px;
		padding: 24px;
	}
	h2,
	p {
		margin: 0;
	}
	h2 {
		font-size: 1.5rem;
	}
	.current {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px;
		border-radius: 12px;
		background: var(--bg);
		color: inherit;
		text-decoration: none;
	}
	.current:hover {
		background: var(--surface-deep);
	}
	.current img,
	.no-picture {
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 8px;
		object-fit: cover;
		box-shadow: 0 0 0 2px var(--accent);
	}
	.no-picture {
		background: var(--line);
	}
	.current > span {
		display: grid;
		min-width: 0;
	}
	.when {
		color: var(--ink-soft);
		font-size: 0.8125rem;
	}
	.current strong {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.buttons {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		margin-top: 4px;
	}
	@media (max-width: 560px) {
		.inner {
			padding: 14px 16px 24px;
		}
		.buttons .btn {
			flex: 1;
		}
	}
</style>
