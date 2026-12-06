<script lang="ts">
	import X from "@lucide/svelte/icons/x";
	import {
		loadAvatarSource,
		renderAvatar,
		type AvatarSource
	} from "$lib/upload";

	let {
		onsave
	}: {
		onsave: (blob: Blob) => void;
	} = $props();

	const MAX_ZOOM = 4;

	let dialog = $state<HTMLDialogElement>();
	let stage = $state<HTMLDivElement>();
	let source: AvatarSource | null = null;
	let url = $state<string | null>(null);
	let width = $state(1);
	let height = $state(1);
	// Stage size, and the circle's size inside it (the rest shows the dimmed picture)
	let stageWidth = $state(300);
	let stageHeight = $state(300);
	let view = $state(220);
	let zoom = $state(1);
	// The point of the picture (in its own pixels) at the middle of the circle
	let cx = $state(0);
	let cy = $state(0);
	let saving = $state(false);

	const scale = $derived((view / Math.min(width, height)) * zoom);

	function clamp() {
		const half = view / (2 * scale);
		cx = Math.min(Math.max(cx, half), width - half);
		cy = Math.min(Math.max(cy, half), height - half);
	}

	function setZoom(next: number) {
		zoom = Math.min(Math.max(next, 1), MAX_ZOOM);
		clamp();
	}

	/** Throws an ImageError when the file can't be used. */
	export async function open(file: File) {
		const loaded = await loadAvatarSource(file);
		cleanup();
		source = loaded;
		width = loaded.width || 1;
		height = loaded.height || 1;
		url = URL.createObjectURL(file);
		zoom = 1;
		cx = width / 2;
		cy = height / 2;
		saving = false;
		dialog?.showModal();
		measure();
	}

	// Read after the dialog is shown: a closed dialog has no size
	function measure() {
		if (stage?.clientWidth) {
			stageWidth = stage.clientWidth;
			stageHeight = stage.clientHeight;
			view = Math.min(stageWidth, stageHeight) * 0.72;
		}
		clamp();
	}

	function cleanup() {
		if (url) URL.revokeObjectURL(url);
		url = null;
		if (source && "close" in source) source.close();
		source = null;
	}

	function close() {
		dialog?.close();
	}

	async function save() {
		if (!source) return;
		saving = true;
		const size = Math.min(width, height) / zoom;
		try {
			const blob = await renderAvatar(source, {
				x: cx - size / 2,
				y: cy - size / 2,
				size
			});
			close();
			onsave(blob);
		} finally {
			saving = false;
		}
	}

	// Dragging with one finger or the mouse, pinching with two fingers
	const pointers = new Map<number, { x: number; y: number }>();
	let pinchStart = 0;
	let pinchZoom = 1;

	function distance() {
		const [a, b] = [...pointers.values()];
		return Math.hypot(a.x - b.x, a.y - b.y);
	}

	function pointerdown(e: PointerEvent) {
		stage?.setPointerCapture(e.pointerId);
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (pointers.size === 2) {
			pinchStart = distance();
			pinchZoom = zoom;
		}
	}

	function pointermove(e: PointerEvent) {
		const last = pointers.get(e.pointerId);
		if (!last) return;
		const now = { x: e.clientX, y: e.clientY };
		pointers.set(e.pointerId, now);
		if (pointers.size === 2) {
			if (pinchStart > 0) setZoom((pinchZoom * distance()) / pinchStart);
			return;
		}
		cx -= (now.x - last.x) / scale;
		cy -= (now.y - last.y) / scale;
		clamp();
	}

	function pointerup(e: PointerEvent) {
		pointers.delete(e.pointerId);
		pinchStart = 0;
	}

	function keydown(e: KeyboardEvent) {
		const step = 10 / scale;
		const moves: Record<string, [number, number]> = {
			ArrowLeft: [-step, 0],
			ArrowRight: [step, 0],
			ArrowUp: [0, -step],
			ArrowDown: [0, step]
		};
		if (moves[e.key]) {
			cx += moves[e.key][0];
			cy += moves[e.key][1];
			clamp();
		} else if (e.key === "+" || e.key === "=") setZoom(zoom * 1.1);
		else if (e.key === "-") setZoom(zoom / 1.1);
		else return;
		e.preventDefault();
	}

	// Svelte's onwheel is passive, so scrolling the page couldn't be stopped
	$effect(() => {
		const el = stage;
		if (!el) return;
		const wheel = (e: WheelEvent) => {
			e.preventDefault();
			setZoom(zoom * Math.exp(-e.deltaY * 0.002));
		};
		el.addEventListener("wheel", wheel, { passive: false });
		return () => el.removeEventListener("wheel", wheel);
	});
</script>

<svelte:window onresize={() => dialog?.open && measure()} />

<dialog
	bind:this={dialog}
	class="crop-dialog"
	aria-labelledby="crop-title"
	onclose={cleanup}
	onclick={(e) => e.target === dialog && close()}
>
	<div class="inner">
		<div class="head">
			<h2 id="crop-title">Position your picture</h2>
		</div>
		<p class="muted">Drag to move it. Zoom with the slider.</p>
		<!-- A drag surface with its own keyboard controls; Svelte doesn't count role="application" as interactive -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div
			bind:this={stage}
			class="stage"
			role="application"
			aria-label="Picture position. Use the arrow keys to move and plus or minus to zoom."
			tabindex="0"
			onpointerdown={pointerdown}
			onpointermove={pointermove}
			onpointerup={pointerup}
			onpointercancel={pointerup}
			onkeydown={keydown}
		>
			{#if url}
				<img
					src={url}
					alt=""
					draggable="false"
					style:width="{width * scale}px"
					style:height="{height * scale}px"
					style:transform="translate({stageWidth / 2 - cx * scale}px, {stageHeight /
						2 -
						cy * scale}px)"
				/>
			{/if}
			<div
				class="mask"
				style:width="{view}px"
				style:height="{view}px"
				aria-hidden="true"
			></div>
		</div>
		<label class="zoom">
			<span>Zoom</span>
			<input
				type="range"
				min="1"
				max={MAX_ZOOM}
				step="0.01"
				value={zoom}
				oninput={(e) => setZoom(Number(e.currentTarget.value))}
			/>
		</label>
		<div class="buttons">
			<button type="button" class="btn btn-secondary" onclick={close}
				>Cancel</button
			>
			<button type="button" class="btn" disabled={saving} onclick={save}
				>{saving ? "Saving…" : "Save picture"}</button
			>
		</div>
		<!-- Last in the tab order, so opening the dialog focuses the picture, not this -->
		<button
			type="button"
			class="icon-button close"
			onclick={close}
			aria-label="Close"><X size={16} aria-hidden="true" /></button
		>
	</div>
</dialog>

<style>
	.crop-dialog {
		width: min(600px, calc(100vw - 32px));
		padding: 0;
		border: none;
		border-radius: 20px;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.crop-dialog::backdrop {
		background: rgba(0, 0, 0, 0.6);
	}
	.inner {
		position: relative;
		display: grid;
		gap: 12px;
		padding: 20px;
	}
	h2,
	p {
		margin: 0;
	}
	h2 {
		font-size: 1.25rem;
	}
	.stage {
		position: relative;
		width: 100%;
		aspect-ratio: 1;
		max-height: 58vh;
		overflow: hidden;
		border-radius: 8px;
		background: #111;
		cursor: grab;
		touch-action: none;
		user-select: none;
	}
	.stage:active {
		cursor: grabbing;
	}
	.stage:focus-visible {
		outline: 2px solid var(--ink);
		outline-offset: 2px;
	}
	img {
		position: absolute;
		top: 0;
		left: 0;
		max-width: none;
		pointer-events: none;
	}
	.mask {
		position: absolute;
		top: 50%;
		left: 50%;
		translate: -50% -50%;
		border-radius: 50%;
		box-shadow: 0 0 0 100vmax rgba(0, 0, 0, 0.55);
		outline: 2px solid rgba(255, 255, 255, 0.8);
		pointer-events: none;
	}
	.zoom {
		display: flex;
		align-items: center;
		gap: 12px;
		font-weight: 600;
	}
	.zoom input {
		flex: 1;
		min-height: 0;
		padding: 0;
		border: none;
		background: none;
		accent-color: var(--accent);
	}
	.head {
		padding-right: 44px;
	}
	.head h2 {
		margin: 0;
	}
	.close {
		position: absolute;
		top: 16px;
		right: 16px;
	}
	.buttons {
		display: flex;
		justify-content: flex-end;
		gap: 10px;
		flex-wrap: wrap;
	}
	/* Phones: the two buttons share the width */
	@media (max-width: 560px) {
		.buttons {
			display: grid;
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
