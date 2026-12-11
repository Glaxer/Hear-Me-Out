<script lang="ts">
	import Share from "@lucide/svelte/icons/share";
	import X from "@lucide/svelte/icons/x";
	import { goto } from "$app/navigation";
	import {
		imageFileName,
		renderTierListImage,
		type ExportOptions,
		type ShareExtra,
		type ShareSave
	} from "$lib/exportImage";
	import { copyText } from "$lib/clipboard";
	import Skeleton from "./Skeleton.svelte";
	import { toast } from "$lib/toast.svelte";

	/**
	 * "Share": one dialog with every way to share a tier list (or a verdict):
	 * copy the link, copy the picture, or download the picture.
	 * Without `shareUrl` (not saved yet, or private) only the picture options are offered,
	 * with `noLinkHint` explaining why.
	 * `optional` adds a checkbox for leaving an extra section (e.g. hot takes) out of the picture;
	 * `extras` adds several, each with its own starting state.
	 * With `save` (an unsaved ranking), copying or downloading saves it first and then
	 * opens the saved page.
	 */
	let {
		options,
		shareUrl = null,
		noLinkHint = "",
		optional = null,
		extras = [],
		save = null
	}: {
		options: ExportOptions;
		shareUrl?: string | null;
		noLinkHint?: string;
		optional?: { key: "divisive" | "hotTakes"; label: string } | null;
		extras?: ShareExtra[];
		save?: ShareSave | null;
	} = $props();

	let includeExtra = $state(true);
	// svelte-ignore state_referenced_locally
	let extrasOn = $state(extras.map((e) => e.on));
	/** What actually goes into the picture, with or without the optional sections. */
	const pictureOptions = $derived<ExportOptions>(
		extras.reduce(
			(o, e, i) => e.apply(o, extrasOn[i] ?? e.on),
			optional && !includeExtra
				? { ...options, [optional.key]: undefined }
				: options
		)
	);

	let dialog = $state<HTMLDialogElement>();
	let blob = $state<Blob | null>(null);
	let previewUrl = $state<string | null>(null);
	let busy = $state(false);
	let failed = $state(false);
	let saving = $state(false);
	const showLink = $derived(!!shareUrl || !!save?.link);

	const fileName = $derived(imageFileName(options.title));
	// Copying images needs ClipboardItem (all current desktop browsers; some older phones lack it)
	let canCopy = $state(false);

	/** Counts renders, so a slow older render can't overwrite a newer one. */
	let renderId = 0;

	async function render() {
		const id = ++renderId;
		busy = true;
		failed = false;
		// Drop the old picture straight away, so it's clear a new one is being made
		// and nothing can copy or download the old one meanwhile
		if (previewUrl) URL.revokeObjectURL(previewUrl);
		previewUrl = null;
		blob = null;
		try {
			const next = await renderTierListImage(pictureOptions);
			if (id !== renderId) return;
			blob = next;
			previewUrl = URL.createObjectURL(next);
		} catch {
			if (id === renderId) failed = true;
		} finally {
			if (id === renderId) busy = false;
		}
	}

	async function open() {
		// Known before the picture is ready, so the buttons don't shift when it arrives
		canCopy =
			typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;
		dialog?.showModal();
		if (!blob) await render(); // otherwise already rendered
	}

	/** Ticking or unticking the extra section redraws the preview straight away. */
	function toggleExtra(event: Event) {
		includeExtra = (event.currentTarget as HTMLInputElement).checked;
		render();
	}

	function close() {
		dialog?.close();
	}

	/** Saves first (when there's `save`), then shows the saved page. */
	async function saveAndOpen(
		pending: Promise<string | null>,
		done: () => void
	) {
		saving = true;
		const path = await pending;
		saving = false;
		if (!path) return;
		done();
		close();
		await goto(path);
	}

	async function copyLink() {
		if (shareUrl) {
			if (await copyText(shareUrl)) {
				toast("Link copied. Paste it anywhere to share.");
				close();
			} else {
				toast(
					"Couldn’t copy the link. Copy it from the address bar instead.",
					"error"
				);
			}
			return;
		}
		if (!save) return;
		const pending = save.run();
		const linkOf = (path: string) => new URL(path, location.origin).href;
		// The clipboard has to be written during the click, so it waits for the save
		// instead of being written after it (Safari refuses otherwise)
		let copied: Promise<boolean>;
		if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
			const text = pending.then((path) => {
				if (!path) throw new Error("Not saved");
				return new Blob([linkOf(path)], { type: "text/plain" });
			});
			copied = navigator.clipboard
				.write([new ClipboardItem({ "text/plain": text })])
				.then(
					() => true,
					() => false
				);
		} else {
			copied = pending.then((path) => !!path && copyText(linkOf(path)));
		}
		await saveAndOpen(pending, () => {});
		if (await copied) toast("Link copied. Paste it anywhere to share.");
		else if (await pending)
			toast(
				"Couldn’t copy the link. Copy it from the address bar instead.",
				"error"
			);
	}

	async function copy() {
		if (!blob) return;
		try {
			await navigator.clipboard.write([
				new ClipboardItem({ "image/png": blob })
			]);
		} catch {
			toast("Couldn’t copy the image. Try Download instead.", "error");
			return;
		}
		const copied = () => toast("Image copied. Paste it anywhere with Ctrl+V.");
		if (save) {
			await saveAndOpen(save.run(), copied);
		} else {
			copied();
			close();
		}
	}

	async function download() {
		if (!previewUrl) return;
		const a = Object.assign(document.createElement("a"), {
			href: previewUrl,
			download: fileName
		});
		a.click();
		if (save) await saveAndOpen(save.run(), () => {});
		else close();
	}

	// The tier list can change (e.g. after editing); render a fresh image next time
	$effect(() => {
		void options;
		return () => {
			if (previewUrl) URL.revokeObjectURL(previewUrl);
			previewUrl = null;
			blob = null;
		};
	});
</script>

<button class="btn btn-secondary btn-small export" type="button" onclick={open}>
	<Share size={16} aria-hidden="true" />Share
</button>

<dialog
	bind:this={dialog}
	class="export-dialog"
	aria-labelledby="export-title"
	onclick={(e) => e.target === dialog && close()}
>
	<div class="inner">
		<div class="head">
			<h2 id="export-title">Share</h2>
			<button
				type="button"
				class="icon-button"
				onclick={close}
				aria-label="Close"><X size={16} aria-hidden="true" /></button
			>
		</div>

		<div class="preview" aria-busy={busy}>
			{#if failed}
				<p class="form-error" role="alert">
					Sorry, the image couldn’t be created. Please try again.
				</p>
			{:else if previewUrl && !busy}
				<img
					src={previewUrl}
					alt="{options.title}, as it will look as a picture"
				/>
			{:else}
				<!-- The preview area has a fixed height, so swapping to this doesn't make the
				     dialog jump -->
				<div class="loading">
					<Skeleton height="100%" radius="0" label="Creating the image…" />
					<span class="loading-text" aria-hidden="true"
						>Creating the image…</span
					>
				</div>
			{/if}
		</div>

		{#each extras as extra, i (extra.label)}
			<label class="extra">
				<input
					type="checkbox"
					checked={extrasOn[i]}
					onchange={(e) => {
						extrasOn[i] = e.currentTarget.checked;
						render();
					}}
				/>
				{extra.label}
			</label>
		{/each}
		{#if optional}
			<label class="extra">
				<input type="checkbox" checked={includeExtra} onchange={toggleExtra} />
				{optional.label}
			</label>
		{/if}

		<div class="actions">
			{#if !showLink && noLinkHint}
				<p class="muted no-link">{noLinkHint}</p>
			{/if}
			{#if showLink}
				<button type="button" class="btn" onclick={copyLink} disabled={saving}
					>Copy link</button
				>
			{/if}
			{#if canCopy}
				<button
					type="button"
					class="btn"
					class:btn-secondary={showLink}
					onclick={copy}
					disabled={busy || !blob || saving}>Copy image</button
				>
			{/if}
			<button
				type="button"
				class="btn btn-secondary"
				onclick={download}
				disabled={busy || !blob || saving}>Download image</button
			>
		</div>
	</div>
</dialog>

<style>
	.export {
		white-space: nowrap;
	}
	.export-dialog {
		width: min(760px, calc(100vw - 32px));
		max-height: calc(100vh - 32px);
		padding: 0;
		border: none;
		border-radius: 20px;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.export-dialog::backdrop {
		background: rgba(0, 0, 0, 0.6);
	}
	.inner {
		display: grid;
		gap: 14px;
		padding: 18px;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.head h2 {
		margin: 0;
		font-size: 1.25rem;
	}
	/* Fixed height, so the dialog keeps its size whatever the picture's height
	   (taller pictures scroll, shorter ones sit in the middle) */
	.preview {
		display: flex;
		height: min(60vh, 620px);
		overflow: auto;
		border-radius: var(--radius-small);
		background: var(--surface-2);
	}
	/* Auto margins centre a short picture but still let a tall one scroll from the top */
	.preview > :global(*) {
		width: 100%;
		margin: auto 0;
		flex: none;
	}
	.preview img {
		height: auto;
	}
	.loading {
		position: relative;
		height: 100%;
	}
	.loading-text {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 0.9375rem;
		color: var(--ink-soft);
	}
	.extra {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 0.9375rem;
		cursor: pointer;
		justify-self: start;
	}
	.extra input {
		width: 18px;
		height: 18px;
		padding: 0;
		margin: 0;
		accent-color: var(--accent);
	}
	.no-link {
		margin: 0 auto 0 0;
		font-size: 0.875rem;
		align-self: center;
	}
	.actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		flex-wrap: wrap;
	}
	/* Phones: the preview only as tall as the picture; the first action full width,
	   the other two side by side */
	@media (max-width: 560px) {
		.preview {
			height: auto;
			max-height: 50vh;
		}
		.preview > :global(*) {
			margin: 0;
		}
		.loading {
			height: 240px;
		}
		.actions {
			display: grid;
			grid-template-columns: 1fr 1fr;
		}
		.actions > :first-child,
		.actions > :last-child:nth-child(2) {
			grid-column: 1 / -1;
		}
		.actions .btn {
			padding-inline: 12px;
			white-space: nowrap;
		}
		.no-link {
			margin: 0;
		}
	}
</style>
