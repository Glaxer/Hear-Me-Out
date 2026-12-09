<script lang="ts">
	import ImageOff from "@lucide/svelte/icons/image-off";
	import X from "@lucide/svelte/icons/x";
	import Check from "@lucide/svelte/icons/check";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import { tick } from "svelte";
	import { flip } from "svelte/animate";
	import {
		imagesToItems,
		MAX_ITEMS,
		newItem,
		type EditableItem
	} from "$lib/items";
	import { toast } from "$lib/toast.svelte";
	import { ImageError, processImage } from "$lib/upload";

	/**
	 * Add, rename, re-image, reorder and remove template items. `max`: most items allowed.
	 * Reordering:
	 * - Mouse: press anywhere on a card (not its name field or buttons) and move.
	 * - Touch: hold a card for a moment until it lifts, then drag (a quick swipe still scrolls).
	 * - The grip handle drags straight away, and with focus the arrow keys move the card.
	 */
	let {
		items = $bindable(),
		max = MAX_ITEMS
	}: { items: EditableItem[]; max?: number } = $props();

	let dragging = $state(false);
	let processing = $state<{ done: number; total: number } | null>(null);
	let problems = $state<string[]>([]);
	let textLabel = $state("");
	let bulkText = $state("");
	let fileInput = $state<HTMLInputElement>();

	const spaceLeft = $derived(max - items.length);

	/**
	 * Items added since the box was last closed. They're listed right under the add controls,
	 * so they can be renamed straight away instead of at the end of a long list.
	 */
	let justAdded = $state<string[]>([]);
	const recent = $derived(
		justAdded.flatMap((key) => {
			const index = items.findIndex((i) => i.key === key);
			return index >= 0 ? [{ item: items[index], index }] : [];
		})
	);
	/** "97, 98 and 99", or "12–40" for many. */
	function positions(list: number[]): string {
		if (list.length > 4) return `${list[0]}–${list[list.length - 1]}`;
		return list.length > 1
			? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`
			: String(list[0]);
	}

	/** Shrinks each image and adds it as an item named after the file. */
	async function addFiles(files: File[]) {
		if (files.length === 0) return;
		problems = [];
		const result = await imagesToItems(
			files,
			spaceLeft,
			(item) => {
				items.push(item);
				justAdded.push(item.key);
			},
			(done, total) => (processing = { done, total }),
			max
		);
		processing = null;
		problems = result.problems;
		const added = result.added;

		if (added > 0) toast(`Added ${added} ${added === 1 ? "item" : "items"}.`);
		if (problems.length && added === 0)
			toast("No images were added. See the details below.", "error");
	}

	function onPick(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		input.value = ""; // allow picking the same files again
		addFiles(files);
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		dragging = false;
		addFiles(Array.from(e.dataTransfer?.files ?? []));
	}

	/** Paste screenshots or copied images straight into the template. */
	function onPaste(e: ClipboardEvent) {
		const target = e.target;
		if (
			target instanceof Element &&
			target.closest('input[type="text"], textarea')
		)
			return; // normal text paste
		const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
			f.type.startsWith("image/")
		);
		if (files.length) {
			e.preventDefault();
			addFiles(files);
		}
	}

	async function replaceImage(item: EditableItem, e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file) return;
		try {
			const image = await processImage(file);
			if (item.blob && item.preview) URL.revokeObjectURL(item.preview);
			item.blob = image.thumb;
			item.fullBlob = image.full;
			item.imagePath = null;
			item.fullImagePath = null;
			item.preview = URL.createObjectURL(image.thumb);
		} catch (err) {
			toast(
				`${file.name}: ${err instanceof ImageError ? err.message : "something went wrong"}.`,
				"error"
			);
		}
	}

	function removeImage(item: EditableItem) {
		if (item.blob && item.preview) URL.revokeObjectURL(item.preview);
		item.blob = null;
		item.fullBlob = null;
		item.imagePath = null;
		item.fullImagePath = null;
		item.preview = null;
	}

	function removeItem(index: number) {
		const [item] = items.splice(index, 1);
		if (item?.blob && item.preview) URL.revokeObjectURL(item.preview);
	}

	function addText() {
		const label = textLabel.trim().slice(0, 80);
		if (!label || spaceLeft <= 0) return;
		const item = newItem(label);
		items.push(item);
		justAdded.push(item.key);
		textLabel = "";
	}

	function addTextList() {
		const labels = bulkText
			.split("\n")
			.map((l) => l.trim().slice(0, 80))
			.filter(Boolean)
			.slice(0, spaceLeft);
		for (const label of labels) {
			const item = newItem(label);
			items.push(item);
			justAdded.push(item.key);
		}
		if (labels.length)
			toast(
				`Added ${labels.length} ${labels.length === 1 ? "item" : "items"}.`
			);
		bulkText = "";
	}

	// ---------- Reordering ----------

	let grid = $state<HTMLUListElement>();
	/** The item being dragged by its handle. */
	let draggingKey = $state<string | null>(null);
	/** The card the pointer was last over, so each card only triggers one move. */
	let lastOver: string | null = null;

	function move(from: number, to: number) {
		if (from === to || from < 0 || to < 0 || to >= items.length) return;
		const [item] = items.splice(from, 1);
		items.splice(to, 0, item);
	}

	function onGripDown(e: PointerEvent, key: string) {
		if (e.button !== 0) return;
		e.preventDefault();
		startDrag(key);
	}

	function startDrag(key: string) {
		clearPending();
		draggingKey = key;
		lastOver = key;
		// Listen on the window: moving the card in the page would end pointer capture on it
		window.addEventListener("pointermove", onGripMove);
		window.addEventListener("pointerup", onGripUp);
		window.addEventListener("pointercancel", onGripUp);
	}

	/** How long to hold a card on a touch screen before it can be dragged. */
	const HOLD_MS = 350;
	/** A card that's been pressed, waiting to become a drag (mouse: move; touch: hold). */
	let pending: {
		key: string;
		x: number;
		y: number;
		touch: boolean;
		timer?: ReturnType<typeof setTimeout>;
	} | null = null;
	/** The card being held on a touch screen (it shrinks a little while you hold). */
	let holdingKey = $state<string | null>(null);
	/** Set once a drag has really started, so the click that ends it doesn't open anything. */
	let dragged = false;

	function onCardDown(e: PointerEvent, key: string) {
		if (e.button !== 0 || items.length < 2 || draggingKey) return;
		const target = e.target as HTMLElement;
		// The name field and buttons keep working normally
		if (target.closest(".label-input, button")) return;
		const touch = e.pointerType !== "mouse";
		pending = { key, x: e.clientX, y: e.clientY, touch };
		if (touch) {
			holdingKey = key;
			pending.timer = setTimeout(() => {
				navigator.vibrate?.(15);
				dragged = true;
				startDrag(key);
			}, HOLD_MS);
		}
		window.addEventListener("pointermove", onPendingMove);
		window.addEventListener("pointerup", clearPending);
		window.addEventListener("pointercancel", clearPending);
	}

	function onPendingMove(e: PointerEvent) {
		if (!pending) return;
		const moved = Math.hypot(e.clientX - pending.x, e.clientY - pending.y);
		if (pending.touch) {
			// Moving before the hold is up means scrolling, not dragging
			if (moved > 10) clearPending();
		} else if (moved > 6) {
			dragged = true;
			startDrag(pending.key);
			onGripMove(e);
		}
	}

	function clearPending() {
		if (pending?.timer) clearTimeout(pending.timer);
		pending = null;
		holdingKey = null;
		window.removeEventListener("pointermove", onPendingMove);
		window.removeEventListener("pointerup", clearPending);
		window.removeEventListener("pointercancel", clearPending);
	}

	/** Swallows the click that ends a drag, so dropping on a picture doesn't open the file picker. */
	function swallowClick(e: MouseEvent) {
		e.preventDefault();
		e.stopPropagation();
	}

	// While dragging with a finger, the page mustn't scroll (needs a non-passive listener)
	$effect(() => {
		const stopScroll = (e: TouchEvent) => {
			// Only once dragging: a swipe that starts on a card must still scroll the page
			if (draggingKey) e.preventDefault();
		};
		window.addEventListener("touchmove", stopScroll, { passive: false });
		return () => window.removeEventListener("touchmove", stopScroll);
	});

	/** While dragging: the card jumps into the place of whichever card the pointer is over. */
	function onGripMove(e: PointerEvent) {
		if (!draggingKey || !grid) return;
		// Near the top or bottom of the screen: scroll, so long lists can be reordered too
		const edge = 60;
		if (e.clientY < edge) window.scrollBy(0, -14);
		else if (e.clientY > window.innerHeight - edge) window.scrollBy(0, 14);

		// Compare with where cards sit in the layout (offsetLeft/Top), not where they are drawn
		// mid-animation, so the cards sliding aside don't confuse which one is under the pointer
		const box = grid.getBoundingClientRect();
		const x = e.clientX - box.left;
		const y = e.clientY - box.top;
		for (const card of grid.querySelectorAll<HTMLElement>("[data-key]")) {
			const inside =
				x >= card.offsetLeft &&
				x <= card.offsetLeft + card.offsetWidth &&
				y >= card.offsetTop &&
				y <= card.offsetTop + card.offsetHeight;
			if (!inside) continue;
			const key = card.dataset.key!;
			if (key === lastOver) return;
			lastOver = key;
			if (key !== draggingKey)
				move(
					items.findIndex((i) => i.key === draggingKey),
					items.findIndex((i) => i.key === key)
				);
			return;
		}
	}

	function onGripUp() {
		draggingKey = null;
		lastOver = null;
		if (dragged) {
			dragged = false;
			window.addEventListener("click", swallowClick, true);
			setTimeout(
				() => window.removeEventListener("click", swallowClick, true),
				0
			);
		}
		window.removeEventListener("pointermove", onGripMove);
		window.removeEventListener("pointerup", onGripUp);
		window.removeEventListener("pointercancel", onGripUp);
	}

	/** Keyboard: arrow keys move the item one place; focus follows it. */
	async function onGripKey(e: KeyboardEvent, index: number) {
		const step =
			e.key === "ArrowLeft" || e.key === "ArrowUp"
				? -1
				: e.key === "ArrowRight" || e.key === "ArrowDown"
					? 1
					: 0;
		if (!step) return;
		e.preventDefault();
		const key = items[index].key;
		move(index, index + step);
		await tick();
		grid?.querySelector<HTMLElement>(`[data-key="${key}"] .grip`)?.focus();
	}
</script>

<svelte:window onpaste={onPaste} />

<div class="items-editor">
	<!-- Images: click to choose, drag files in, or paste -->
	<div
		class="dropzone"
		class:dragging
		class:busy={processing}
		role="button"
		tabindex="0"
		aria-label="Add images. Choose files or drop them here."
		onclick={() => fileInput?.click()}
		onkeydown={(e) =>
			(e.key === "Enter" || e.key === " ") &&
			(e.preventDefault(), fileInput?.click())}
		ondragenter={(e) => (e.preventDefault(), (dragging = true))}
		ondragover={(e) => e.preventDefault()}
		ondragleave={(e) => {
			if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node))
				dragging = false;
		}}
		ondrop={onDrop}
	>
		{#if processing}
			<strong>Adding images… {processing.done}/{processing.total}</strong>
			<div class="progress" aria-hidden="true">
				<span style:width="{(processing.done / processing.total) * 100}%"
				></span>
			</div>
		{:else}
			<!-- A stack of pictures: you can add several at once -->
			<svg
				class="drop-icon"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.75"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<rect x="7" y="3" width="14" height="14" rx="2" />
				<circle cx="11.5" cy="7.5" r="1.3" />
				<path d="m21 13-3.5-3.5L10 17" />
				<path d="M4 7v11a2 2 0 0 0 2 2h11" />
			</svg>
			<strong
				>{#if dragging}Drop to add them{:else}<span class="touch-hint"
						>Add pictures</span
					><span class="mouse-hint">Drop images here, or click to choose</span
					>{/if}</strong
			>
			<span class="muted"
				>Pick as many as you like. Each image becomes an item, named after its
				file.</span
			>
		{/if}
		<input
			bind:this={fileInput}
			type="file"
			accept="image/*,.heic,.heif"
			multiple
			hidden
			onchange={onPick}
		/>
	</div>

	{#if problems.length}
		<div class="problems" role="alert">
			<div class="problems-head">
				<strong>Some files couldn’t be added</strong>
				<button
					type="button"
					class="link-button"
					onclick={() => (problems = [])}>Dismiss</button
				>
			</div>
			<ul>
				{#each problems as p, i (i)}<li>{p}</li>{/each}
			</ul>
		</div>
	{/if}

	<!-- Text-only items -->
	<div class="text-add">
		<input
			type="text"
			bind:value={textLabel}
			maxlength="80"
			placeholder="Or type an item name and press Enter"
			aria-label="New text item"
			onkeydown={(e) => e.key === "Enter" && (e.preventDefault(), addText())}
		/>
		<button
			class="btn btn-secondary btn-small"
			type="button"
			onclick={addText}
			disabled={!textLabel.trim() || spaceLeft <= 0}
		>
			Add
		</button>
	</div>
	<details class="bulk">
		<summary>Paste a list of names</summary>
		<textarea
			bind:value={bulkText}
			placeholder={"Lasagne\nFish fingers\nSalad bar"}></textarea>
		<button
			class="btn btn-secondary btn-small"
			type="button"
			onclick={addTextList}
			disabled={!bulkText.trim()}
		>
			Add these
		</button>
	</details>

	{#if recent.length}
		<section class="just-added" aria-labelledby="just-added-title">
			<div class="just-head">
				<h3 id="just-added-title">Just added · {recent.length}</h3>
				<button
					type="button"
					class="done"
					onclick={() => (justAdded = [])}
					aria-label="Done, close this list"
					title="Done"
					><Check size={18} strokeWidth={3} aria-hidden="true" /></button
				>
			</div>
			<ul>
				{#each recent as { item, index } (item.key)}
					<li>
						<span class="mini"
							>{#if item.preview}<img src={item.preview} alt="" />{/if}</span
						>
						<input
							class="label-input"
							type="text"
							bind:value={item.label}
							maxlength="80"
							required
							placeholder="Item name"
							aria-label="Name of new item {index + 1}"
						/>
						<button
							type="button"
							class="trash"
							onclick={() => removeItem(index)}
							aria-label="Remove {item.label || `item ${index + 1}`}"
							><Trash2 size={17} aria-hidden="true" /></button
						>
					</li>
				{/each}
			</ul>
			<p class="muted">
				{recent.length === 1 ? "It goes" : "They go"} to the end of the list ({positions(
					recent.map((r) => r.index + 1)
				)}).
			</p>
		</section>
	{/if}

	<!-- The items -->
	<div class="items-head">
		<span class="field-label">Items</span>
		<span class="muted">{items.length}/{max}</span>
	</div>
	{#if items.length}
		<p class="muted reorder-hint">
			<span class="hint-pointer"
				>Click a name to rename it, click a picture to replace it.{#if items.length > 1}{" "}Drag
					to move.{/if}</span
			>
			<span class="hint-touch"
				>Tap a name to rename it, tap a picture to replace it.{#if items.length > 1}{" "}Hold
					to move.{/if}</span
			>
		</p>
	{/if}

	{#if items.length}
		<ul class="item-grid" bind:this={grid}>
			{#each items as item, i (item.key)}
				<li
					class="item-card"
					class:is-new={!item.id}
					class:dragging={draggingKey === item.key}
					class:holding={holdingKey === item.key && draggingKey !== item.key}
					data-key={item.key}
					onpointerdown={(e) => onCardDown(e, item.key)}
					oncontextmenu={(e) =>
						(holdingKey || draggingKey) && e.preventDefault()}
					animate:flip={{ duration: 180 }}
				>
					{#if items.length > 1}
						<button
							type="button"
							class="grip"
							aria-label="Move {item.label || `item ${i + 1}`} (position {i +
								1} of {items.length}). Drag, or use the arrow keys."
							onpointerdown={(e) => onGripDown(e, item.key)}
							onkeydown={(e) => onGripKey(e, i)}
						>
							<svg viewBox="0 0 12 18" aria-hidden="true">
								{#each [3, 9, 15] as y (y)}
									<circle cx="3" cy={y} r="1.6" />
									<circle cx="9" cy={y} r="1.6" />
								{/each}
							</svg>
							<span class="position">{i + 1}</span>
						</button>
					{/if}
					<label
						class="thumb"
						title={item.preview ? "Replace image" : "Add an image"}
					>
						{#if item.preview}
							<img src={item.preview} alt="" />
						{:else}
							<span class="thumb-empty" aria-hidden="true">＋ image</span>
						{/if}
						<span class="visually-hidden"
							>{item.preview ? "Replace" : "Add"} image for {item.label ||
								`item ${i + 1}`}</span
						>
						<input
							type="file"
							accept="image/*,.heic,.heif"
							onchange={(e) => replaceImage(item, e)}
						/>
					</label>
					<input
						class="label-input"
						type="text"
						bind:value={item.label}
						maxlength="80"
						required
						placeholder="Item name"
						aria-label="Name of item {i + 1}"
					/>
					<div class="card-actions">
						{#if item.preview}
							<button
								type="button"
								class="remove-image"
								onclick={() => removeImage(item)}
								aria-label="Remove the picture of {item.label ||
									`item ${i + 1}`}"
								title="Remove picture"
								><ImageOff size={14} aria-hidden="true" /></button
							>
						{/if}
						<button
							type="button"
							class="icon-button remove"
							onclick={() => removeItem(i)}
							aria-label="Remove {item.label || `item ${i + 1}`}"
							><X size={16} aria-hidden="true" /></button
						>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="empty">
			No items yet. Add some images or type a few names above.
		</p>
	{/if}
</div>

<style>
	.items-editor {
		display: grid;
		gap: 12px;
	}
	.dropzone {
		display: grid;
		justify-items: center;
		gap: 6px;
		padding: 28px 16px;
		border: 2px dashed var(--surface-3);
		border-radius: var(--radius);
		background: var(--surface-deep);
		color: var(--ink-soft);
		text-align: center;
		cursor: pointer;
		transition:
			border-color 0.12s ease,
			background 0.12s ease;
	}
	.dropzone:hover,
	.dropzone.dragging {
		border-color: var(--focus);
		background: color-mix(in srgb, var(--focus) 6%, var(--surface));
	}
	.dropzone.busy {
		cursor: progress;
	}
	.drop-icon {
		width: 34px;
		height: 34px;
		margin-bottom: 2px;
		transition: transform 0.12s ease;
	}

	.progress {
		width: min(260px, 80%);
		height: 6px;
		border-radius: 3px;
		background: var(--surface-2);
		overflow: hidden;
	}
	.progress span {
		display: block;
		height: 100%;
		background: var(--focus);
		transition: width 0.15s ease;
	}
	.problems {
		padding: 12px 14px;
		border-radius: var(--radius-small);
		background: color-mix(in srgb, var(--danger) 10%, transparent);
		color: var(--ink);
	}
	.problems-head {
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
	.problems ul {
		margin: 6px 0 0;
		padding-left: 18px;
		font-size: 0.875rem;
	}
	.text-add {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 8px;
	}
	.bulk summary {
		justify-self: start;
		width: fit-content;
		list-style: none;
		cursor: pointer;
		color: var(--ink-soft);
		font-size: 0.9375rem;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.bulk summary::-webkit-details-marker {
		display: none;
	}
	.bulk summary:hover {
		color: var(--ink);
	}
	.bulk[open] {
		display: grid;
		gap: 8px;
		padding: 12px;
		border: 1px solid var(--line);
		border-radius: var(--radius-small);
	}
	.bulk button {
		justify-self: start;
	}
	.just-added {
		display: grid;
		gap: 10px;
		padding: 14px 16px 16px;
		border: 2px solid var(--accent);
		border-radius: var(--radius);
		background: var(--surface);
		animation: pop-in 0.18s ease-out;
	}
	.just-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
	}
	.just-head h3 {
		margin: 0;
		font-family: var(--font-body);
		font-size: 1rem;
		font-weight: 700;
		letter-spacing: 0;
	}
	.done {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		padding: 0;
		border: none;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		cursor: pointer;
	}
	.done:hover {
		background: color-mix(in srgb, var(--accent) 85%, white);
	}
	/* The list scrolls, which clips anything outside it: the padding leaves room for the
	   focus rings of the name fields and the remove buttons */
	.just-added ul {
		list-style: none;
		margin: -6px;
		padding: 6px;
		display: grid;
		gap: 8px;
		max-height: 320px;
		overflow-y: auto;
	}
	.just-added li {
		display: grid;
		grid-template-columns: 48px minmax(0, 1fr) 36px;
		align-items: center;
		gap: 10px;
	}
	.mini {
		width: 48px;
		height: 48px;
		border-radius: 8px;
		overflow: hidden;
		background: var(--surface-2);
	}
	.mini img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.just-added .label-input {
		min-height: 44px;
		font-size: 1rem;
	}
	.trash {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		padding: 0;
		border: none;
		border-radius: 999px;
		background: none;
		color: var(--danger);
		cursor: pointer;
	}
	.trash:hover {
		background: var(--surface-2);
	}
	.just-added p {
		margin: 0;
		font-size: 0.8125rem;
	}
	.items-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		margin-top: 8px;
	}
	.item-grid {
		position: relative; /* the cards' offsetLeft/Top are measured from here */
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
		gap: 16px 14px;
		padding-top: 6px;
	}
	.item-card {
		position: relative;
		display: grid;
		gap: 4px;
		border-radius: var(--radius-small);
		animation: pop-in 0.18s ease-out;
	}
	/* The item's number, as a badge on the picture's top-left corner; also the drag handle */
	.grip {
		position: absolute;
		top: -6px;
		left: -6px;
		z-index: 2;
		display: grid;
		place-items: center;
		min-width: 24px;
		height: 24px;
		padding: 0 5px;
		border: 2px solid var(--bg);
		border-radius: 999px;
		background: var(--badge);
		color: var(--ink);
		font: inherit;
		font-size: 0.6875rem;
		font-weight: 800;
		line-height: 1;
		cursor: grab;
		touch-action: none; /* dragging with a finger moves the card, not the page */
	}
	.grip svg {
		display: none;
	}
	.grip:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	/* Cards can be grabbed anywhere except their name field and buttons */
	.item-card {
		cursor: grab;
		-webkit-touch-callout: none;
		-webkit-user-select: none;
		user-select: none;
	}
	.item-card .label-input {
		-webkit-user-select: text;
		user-select: text;
	}
	/* Holding on a touch screen: the card sinks a little, then lifts when it can be dragged */
	.item-card.holding {
		transform: scale(0.96);
		transition: transform 0.35s ease;
	}
	.reorder-hint {
		margin: -4px 0 0;
		font-size: 0.8125rem;
	}
	.hint-touch {
		display: none;
	}
	@media (hover: none) and (pointer: coarse) {
		.hint-pointer {
			display: none;
		}
		.hint-touch {
			display: inline;
		}
	}
	.item-card.dragging {
		z-index: 3;
		box-shadow:
			0 0 0 3px var(--accent),
			var(--shadow);
	}
	.item-card.dragging .grip {
		cursor: grabbing;
	}
	.thumb {
		position: relative;
		aspect-ratio: 1;
		border-radius: 8px;
		overflow: hidden;
		background: var(--surface);
		display: grid;
		place-items: center;
		cursor: pointer;
	}
	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.thumb-empty {
		color: var(--ink-faint);
		font-size: 0.75rem;
	}
	.thumb:has(.thumb-empty) {
		border: 2px dashed var(--surface-3);
		background: none;
	}
	.thumb input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
	.thumb:focus-within {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.label-input {
		min-height: 32px;
		padding: 4px 8px;
		border-width: 1.5px;
		border-radius: 6px;
		font-size: 0.8125rem;
	}
	/* Its buttons sit on the picture's corners, so it takes no row of its own */
	.card-actions {
		display: contents;
	}
	/* Remove the item: a round ✕ on the picture's top-right corner */
	.card-actions .remove {
		position: absolute;
		top: -6px;
		right: -6px;
		z-index: 2;
		width: 24px;
		height: 24px;
		border: 2px solid var(--bg);
		border-radius: 50%;
		background: var(--surface-3);
		color: var(--ink);
		font-size: 0.75rem;
	}
	.card-actions .remove:hover {
		background: #4a4b52;
	}
	/* Remove just the picture: a small badge on the picture's bottom-right corner. Shown on
	   hover or keyboard focus only, so a long list stays calm */
	.remove-image {
		position: absolute;
		right: 6px;
		bottom: 42px;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		padding: 0;
		border: none;
		border-radius: 999px;
		background: rgb(23 24 28 / 0.85);
		color: var(--ink);
		cursor: pointer;
		opacity: 0;
		transition: opacity 0.12s ease;
	}
	.item-card:hover .remove-image,
	.remove-image:focus-visible {
		opacity: 1;
	}
	.remove-image:hover {
		background: var(--danger-strong);
		color: #17181c;
	}
	@media (hover: none) {
		.remove-image:not(:focus-visible) {
			display: none;
		}
	}
	@media (max-width: 560px) {
		.item-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 14px 12px;
		}
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
	@keyframes pop-in {
		from {
			transform: scale(0.94);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.item-card {
			animation: none;
		}
		.drop-icon {
			transition: none;
		}
	}
	.mouse-hint {
		display: none;
	}
	@media (hover: hover) and (pointer: fine) {
		.touch-hint {
			display: none;
		}
		.mouse-hint {
			display: inline;
		}
	}
</style>
