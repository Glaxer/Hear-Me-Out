<script lang="ts">
	import Trash2 from "@lucide/svelte/icons/trash-2";
	/**
	 * A "Are you sure?" popup in the site's own style, with big buttons. Unlike the browser's
	 * confirm(), it doesn't freeze the page while it's open. Open it with `open()`.
	 */
	let {
		title,
		message = "",
		confirmLabel = "OK",
		cancelLabel = "Cancel",
		danger = false,
		onconfirm
	}: {
		title: string;
		message?: string;
		confirmLabel?: string;
		cancelLabel?: string;
		/** Red confirm button, for things that can't be undone. */
		danger?: boolean;
		onconfirm: () => void;
	} = $props();

	let dialog = $state<HTMLDialogElement>();
	const titleId = $props.id();

	export function open() {
		dialog?.showModal();
	}

	function close() {
		dialog?.close();
	}
</script>

<dialog
	bind:this={dialog}
	class="confirm-dialog"
	aria-labelledby={titleId}
	onclick={(e) => e.target === dialog && close()}
>
	<div class="inner">
		<h2 id={titleId}>{title}</h2>
		{#if message}<p class="muted">{message}</p>{/if}
		<div class="buttons">
			<button type="button" class="btn btn-secondary" onclick={close}
				>{cancelLabel}</button
			>
			<button
				type="button"
				class="btn"
				class:btn-danger={danger}
				onclick={() => {
					close();
					onconfirm();
				}}
				>{#if danger}<Trash2
						size={17}
						aria-hidden="true"
					/>{/if}{confirmLabel}</button
			>
		</div>
	</div>
</dialog>

<style>
	.confirm-dialog {
		width: min(420px, calc(100vw - 32px));
		padding: 0;
		border: none;
		border-radius: 20px;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.confirm-dialog::backdrop {
		background: rgba(0, 0, 0, 0.6);
	}
	.inner {
		display: grid;
		gap: 10px;
		padding: 24px;
	}
	h2,
	p {
		margin: 0;
	}
	h2 {
		font-size: 1.5rem;
	}
	.buttons {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		margin-top: 8px;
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
