<script lang="ts">
	import { onMount, untrack } from "svelte";
	import ItemTile from "./ItemTile.svelte";
	import X from "@lucide/svelte/icons/x";
	import RefreshCw from "@lucide/svelte/icons/refresh-cw";
	import { imageUrl } from "$lib/images";
	import { imagePreview, type PreviewImage } from "$lib/imagePreview";
	import TierControls from "./TierControls.svelte";
	import TierLabel from "./TierLabel.svelte";
	import UnrankableLabel from "./UnrankableLabel.svelte";
	import { UNRANKABLE, unrankedIds } from "$lib/tiers";
	import { tooltip } from "$lib/tooltip";
	import type { Placements, TemplateItem, Tier } from "$lib/types";

	let {
		items,
		initialTiers,
		initialPlacements = {},
		onchange,
		templateTiers = null,
		outdated = false,
		ontemplatetiers,
		unrankableLabel = null
	}: {
		items: TemplateItem[];
		initialTiers: Tier[];
		initialPlacements?: Placements;
		/** Called after every change to the tiers or the ranking (e.g. to keep a draft). */
		onchange?: (tiers: Tier[], placements: Placements) => void;
		/** Ranking a template: its current tiers, which Reset and "Update tiers" bring in. */
		templateTiers?: Tier[] | null;
		/** The template's tiers changed since this ranking started: offer to take them. */
		outdated?: boolean;
		/** Called once the template's tiers are taken. */
		ontemplatetiers?: () => void;
		/** Tier lists: the name of the row for items you can't rank (null = no row). */
		unrankableLabel?: string | null;
	} = $props();

	const POOL = "__pool";

	// Editor state is seeded once from props; after that the editor owns it.
	let tiers = $state<Tier[]>(
		untrack(() => $state.snapshot(initialTiers) as Tier[])
	);
	let placements = $state<Placements>(
		untrack(() => {
			const p: Placements = {};
			for (const t of initialTiers)
				p[t.id] = [...(initialPlacements[t.id] ?? [])];
			p[UNRANKABLE] = [...(initialPlacements[UNRANKABLE] ?? [])];
			return p;
		})
	);
	let pool = $state<string[]>(
		untrack(() =>
			unrankedIds(
				items.map((i) => i.id),
				initialPlacements
			)
		)
	);

	/** Where a dragged item would land: before `beforeId` (null = at the end), plus where to draw the line. */
	interface DropTarget {
		zone: string;
		beforeId: string | null;
		x: number;
		y: number;
		height: number;
	}

	let draggingId = $state<string | null>(null);
	let selectedId = $state<string | null>(null);
	let hoverZone = $state<string | null>(null);
	let drop = $state<DropTarget | null>(null);
	let showTierSettings = $state(false);

	/** True on phones/tablets: there, dragging is done with our own touch handling, not the browser's. */
	let coarsePointer = $state(false);
	onMount(() => {
		coarsePointer = window.matchMedia("(pointer: coarse)").matches;
	});

	const byId = $derived(new Map(items.map((i) => [i.id, i])));
	const itemOrder = $derived(new Map(items.map((i, k) => [i.id, k])));

	/** Only changes how the items to rank are shown; their order isn't saved. */
	let sortAz = $state(false);
	const shownPool = $derived(
		[...pool].sort((a, b) =>
			sortAz
				? (byId.get(a)?.label ?? "").localeCompare(
						byId.get(b)?.label ?? "",
						undefined,
						{ sensitivity: "base", numeric: true }
					)
				: (itemOrder.get(a) ?? 0) - (itemOrder.get(b) ?? 0)
		)
	);

	// Phones and tablets: the items to rank sit in a tray docked at the bottom
	let poolWrap = $state<HTMLElement>();
	let trayHeight = $state<number | null>(null);
	const isTray = () =>
		!!poolWrap && window.matchMedia("(max-width: 900px)").matches;

	function onHandlePointerDown(e: PointerEvent) {
		const handle = e.currentTarget as HTMLElement;
		const list = poolWrap?.querySelector<HTMLElement>(".pool");
		if (!list) return;
		handle.setPointerCapture(e.pointerId);
		const startY = e.clientY;
		const startHeight = list.getBoundingClientRect().height;
		const move = (ev: PointerEvent) => {
			const max = window.innerHeight * 0.7;
			trayHeight = Math.round(
				Math.min(max, Math.max(72, startHeight + startY - ev.clientY))
			);
		};
		const up = () => {
			handle.removeEventListener("pointermove", move);
			handle.removeEventListener("pointerup", up);
			handle.removeEventListener("pointercancel", up);
		};
		handle.addEventListener("pointermove", move);
		handle.addEventListener("pointerup", up);
		handle.addEventListener("pointercancel", up);
	}

	/** The big picture shown on hover (pictures only; text items keep the plain tooltip). */
	function previewFor(item: TemplateItem): PreviewImage | null {
		const src = imageUrl(item.image_path);
		return src
			? {
					src,
					fullSrc: imageUrl(item.full_image_path ?? null),
					label: item.label
				}
			: null;
	}
	const selectedLabel = $derived(
		selectedId ? byId.get(selectedId)?.label : null
	);

	// Serialised for the surrounding <form>
	const tiersJson = $derived(JSON.stringify(tiers));
	const placementsJson = $derived(JSON.stringify(placements));

	// Report changes (the JSON strings are read so this runs on any change, deep or not)
	$effect(() => {
		const t = JSON.parse(tiersJson) as Tier[];
		const p = JSON.parse(placementsJson) as Placements;
		untrack(() => onchange?.(t, p));
	});

	function listFor(zone: string): string[] {
		if (zone === POOL) return pool;
		return (placements[zone] ??= []);
	}

	function detach(id: string) {
		pool = pool.filter((x) => x !== id);
		for (const key of Object.keys(placements)) {
			placements[key] = placements[key].filter((x) => x !== id);
		}
	}

	/** Moves an item into a zone, optionally before another item. */
	function place(id: string, zone: string, beforeId?: string) {
		if (id === beforeId) return;
		detach(id);
		const list = listFor(zone);
		// The pool is always shown sorted, so where it lands there doesn't matter
		const index = beforeId && zone !== POOL ? list.indexOf(beforeId) : -1;
		if (index < 0) list.push(id);
		else list.splice(index, 0, id);
		selectedId = null;
	}

	function onTierRemoved(tierId: string) {
		pool.push(...(placements[tierId] ?? []));
		delete placements[tierId];
	}

	/** Swaps in the template's tiers: placed items stay in tiers that still exist, the rest go back to the pool. */
	function useTemplateTiers() {
		if (!templateTiers) return;
		const fresh = $state.snapshot(templateTiers) as Tier[];
		const keep = new Set(fresh.map((t) => t.id));
		for (const key of Object.keys(placements)) {
			if (keep.has(key) || key === UNRANKABLE) continue;
			pool.push(...placements[key]);
			delete placements[key];
		}
		for (const t of fresh) placements[t.id] ??= [];
		tiers = fresh;
		ontemplatetiers?.();
	}

	function resetAll() {
		useTemplateTiers();
		pool = items.map((i) => i.id);
		for (const key of Object.keys(placements)) placements[key] = [];
		selectedId = null;
	}

	// ---- Drag and drop (mouse) ----
	function onDragStart(e: DragEvent, id: string) {
		draggingId = id;
		if (!e.dataTransfer) return;
		e.dataTransfer.setData("text/plain", id);
		e.dataTransfer.effectAllowed = "move";
		// Use the tile itself as the drag preview (instead of the browser's text/URL label)
		const el = e.currentTarget as HTMLElement;
		const rect = el.getBoundingClientRect();
		e.dataTransfer.setDragImage(
			el,
			e.clientX - rect.left,
			e.clientY - rect.top
		);
	}

	function onDragEnd() {
		draggingId = null;
		hoverZone = null;
		drop = null;
	}

	/**
	 * Finds the gap the pointer is in: before the first tile that is on a lower row,
	 * or on the same row with its middle to the right of the pointer. Otherwise: at the end.
	 */
	function findDropTarget(
		e: { clientX: number; clientY: number },
		zone: string,
		zoneEl: HTMLElement
	): DropTarget {
		const tiles = Array.from(
			zoneEl.querySelectorAll<HTMLElement>(":scope > .editor-tile")
		);
		const box = zoneEl.getBoundingClientRect();
		const originX = box.left + zoneEl.clientLeft;
		const originY = box.top + zoneEl.clientTop;

		for (const tile of tiles) {
			const r = tile.getBoundingClientRect();
			if (
				e.clientY < r.top ||
				(e.clientY <= r.bottom && e.clientX < r.left + r.width / 2)
			) {
				return {
					zone,
					beforeId: tile.dataset.id!,
					x: r.left - originX - 2,
					y: r.top - originY,
					height: r.height
				};
			}
		}

		const last = tiles.at(-1);
		if (last) {
			const r = last.getBoundingClientRect();
			return {
				zone,
				beforeId: null,
				x: r.right - originX + 2,
				y: r.top - originY,
				height: r.height
			};
		}
		// Empty tier: line at the start
		const pad = parseFloat(getComputedStyle(zoneEl).paddingTop) || 4;
		return {
			zone,
			beforeId: null,
			x: pad,
			y: pad,
			height: Math.max(40, zoneEl.clientHeight - pad * 2)
		};
	}

	/** True when dropping here would leave the item exactly where it already is. */
	function isNoMove(target: DropTarget): boolean {
		if (!draggingId) return false;
		const list = listFor(target.zone);
		const index = list.indexOf(draggingId);
		if (index < 0) return false;
		return (
			target.beforeId === draggingId ||
			target.beforeId === (list[index + 1] ?? null)
		);
	}

	function onZoneDragOver(e: DragEvent, zone: string) {
		e.preventDefault();
		if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
		hoverZone = zone;
		const target = findDropTarget(e, zone, e.currentTarget as HTMLElement);
		// Only update when the gap changes, to avoid needless re-renders while the mouse moves
		if (
			!drop ||
			drop.zone !== target.zone ||
			drop.beforeId !== target.beforeId ||
			drop.x !== target.x ||
			drop.y !== target.y
		) {
			drop = target;
		}
	}

	function onZoneDragLeave(e: DragEvent, zone: string) {
		const zoneEl = e.currentTarget as HTMLElement;
		if (zoneEl.contains(e.relatedTarget as Node)) return; // moved onto a tile inside the same tier
		if (hoverZone === zone) hoverZone = null;
		if (drop?.zone === zone) drop = null;
	}

	function onZoneDrop(e: DragEvent, zone: string) {
		e.preventDefault();
		const id = e.dataTransfer?.getData("text/plain") || draggingId;
		const target =
			drop?.zone === zone
				? drop
				: findDropTarget(e, zone, e.currentTarget as HTMLElement);
		if (id) place(id, zone, target.beforeId ?? undefined);
		onDragEnd();
	}

	// ---- Touch dragging (phones/tablets): hold to pick up, drag, let go to drop ----
	const HOLD_MS = 180; // how long to hold before an item lifts (moving earlier = scrolling)
	const MOVE_TOLERANCE = 10; // moving further than this before the hold ends = scrolling
	const EDGE = 80; // px from the screen edge where dragging scrolls the page

	let ghost = $state<{ id: string; x: number; y: number } | null>(null);
	let holdTimer: ReturnType<typeof setTimeout> | undefined;
	let pending: {
		id: string;
		startX: number;
		startY: number;
		x: number;
		y: number;
	} | null = null;
	let touchDragging = false;
	let suppressClick = false;
	let scrollFrame = 0;

	function onTilePointerDown(e: PointerEvent, id: string) {
		if (e.pointerType === "mouse" || touchDragging) return;
		pending = {
			id,
			startX: e.clientX,
			startY: e.clientY,
			x: e.clientX,
			y: e.clientY
		};
		clearTimeout(holdTimer);
		holdTimer = setTimeout(startTouchDrag, HOLD_MS);
		window.addEventListener("pointermove", onTouchMove);
		window.addEventListener("pointerup", onTouchEnd);
		window.addEventListener("pointercancel", cancelTouch);
	}

	function startTouchDrag() {
		if (!pending) return;
		touchDragging = true;
		leftTray = false;
		draggingId = pending.id;
		selectedId = null;
		ghost = { id: pending.id, x: pending.x, y: pending.y };
		navigator.vibrate?.(15);
		// Stop the page from scrolling while an item is being dragged
		document.addEventListener("touchmove", blockScroll, { passive: false });
		scrollFrame = requestAnimationFrame(autoScroll);
		updateTouchDrop();
	}

	function blockScroll(e: TouchEvent) {
		if (touchDragging) e.preventDefault();
	}

	function onTouchMove(e: PointerEvent) {
		if (!pending) return;
		pending.x = e.clientX;
		pending.y = e.clientY;
		if (!touchDragging) {
			// Moved before the hold finished: the person is scrolling, not dragging
			if (
				Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY) >
				MOVE_TOLERANCE
			)
				cancelTouch();
			return;
		}
		ghost = { id: pending.id, x: e.clientX, y: e.clientY };
		updateTouchDrop();
	}

	/** Finds the tier under the finger and the gap to drop into. */
	function updateTouchDrop() {
		if (!pending) return;
		const under = document.elementFromPoint(pending.x, pending.y);
		const zoneEl = under?.closest<HTMLElement>(".drop-zone[data-zone]");
		if (!zoneEl) {
			drop = null;
			hoverZone = null;
			return;
		}
		const zone = zoneEl.dataset.zone!;
		hoverZone = zone;
		drop = findDropTarget(
			{ clientX: pending.x, clientY: pending.y },
			zone,
			zoneEl
		);
	}

	/** Set once the finger has been above the tray, so lifting an item out of it doesn't scroll. */
	let leftTray = false;
	const TRAY_EDGE = 36; // px into the tray's top where dragging scrolls the page down

	/**
	 * Scrolls the page while the finger is near the top edge, or near the bottom edge.
	 * With the tray, scrolling down happens inside the tray's top strip, and only after
	 * the finger has been up among the tiers, so the tier right above it stays reachable.
	 */
	function autoScroll() {
		if (!touchDragging || !pending) return;
		const { y } = pending;
		let speed = 0;
		if (y < EDGE) speed = -Math.ceil((EDGE - y) / 6);
		else if (isTray()) {
			const top = poolWrap!.getBoundingClientRect().top;
			if (y < top) leftTray = true;
			else if (leftTray && y < top + TRAY_EDGE)
				speed = Math.ceil((y - top + 12) / 4);
		} else if (y > window.innerHeight - EDGE)
			speed = Math.ceil((y - (window.innerHeight - EDGE)) / 6);
		if (speed) {
			window.scrollBy(0, speed);
			updateTouchDrop();
		}
		scrollFrame = requestAnimationFrame(autoScroll);
	}

	function onTouchEnd() {
		if (touchDragging && pending) {
			const target = drop;
			if (target && !isNoMove(target))
				place(pending.id, target.zone, target.beforeId ?? undefined);
			// Lifting the finger can also count as a tap on the item; ignore taps for a moment
			suppressClick = true;
			setTimeout(() => (suppressClick = false), 400);
		}
		cancelTouch();
	}

	function cancelTouch() {
		clearTimeout(holdTimer);
		cancelAnimationFrame(scrollFrame);
		window.removeEventListener("pointermove", onTouchMove);
		window.removeEventListener("pointerup", onTouchEnd);
		window.removeEventListener("pointercancel", cancelTouch);
		document.removeEventListener("touchmove", blockScroll);
		if (touchDragging) {
			draggingId = null;
			hoverZone = null;
			drop = null;
		}
		touchDragging = false;
		pending = null;
		ghost = null;
	}

	// ---- Tap / keyboard: select an item, then pick where it goes ----
	function toggleSelect(id: string) {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		selectedId = selectedId === id ? null : id;
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === "Escape") selectedId = null;
	}
</script>

<svelte:window onkeydown={onKeydown} />

<input type="hidden" name="tiers" value={tiersJson} />
<input type="hidden" name="placements" value={placementsJson} />

{#snippet tile(id: string, zone: string)}
	{@const item = byId.get(id)}
	{#if item}
		<button
			type="button"
			class="item-tile editor-tile"
			data-id={id}
			class:dragging={draggingId === id}
			class:selected={selectedId === id}
			draggable={coarsePointer ? "false" : "true"}
			aria-pressed={selectedId === id}
			use:tooltip={item.image_path ? "" : item.label}
			use:imagePreview={previewFor(item)}
			aria-label="{item.label}{selectedId === id ? ' (selected)' : ''}"
			ondragstart={(e) => onDragStart(e, id)}
			ondragend={onDragEnd}
			onpointerdown={(e) => onTilePointerDown(e, id)}
			oncontextmenu={(e) => e.preventDefault()}
			onclick={() => toggleSelect(id)}
		>
			<ItemTile {item} />
		</button>
	{/if}
{/snippet}

{#snippet dropLine(zone: string)}
	{#if drop?.zone === zone && !isNoMove(drop)}
		<span
			class="drop-line"
			aria-hidden="true"
			style:left="{drop.x}px"
			style:top="{drop.y}px"
			style:height="{drop.height}px"
		></span>
	{/if}
{/snippet}

{#snippet placeHere(zone: string, label: string)}
	{#if selectedId}
		<button
			type="button"
			class="place-here"
			onclick={() => selectedId && place(selectedId, zone)}
		>
			<span class="place-long">Place in {label}</span><span class="place-short"
				>Tap to place here</span
			>
		</button>
	{/if}
{/snippet}

{#if outdated}
	<div class="tiers-changed" role="status">
		<span class="tiers-changed-icon" aria-hidden="true"
			><RefreshCw size={18} /></span
		>
		<div class="tiers-changed-text">
			<strong>The template’s tiers have changed</strong>
			<span class="muted"
				>Get the new tiers. Your placed items stay where they are.</span
			>
		</div>
		<button type="button" class="btn btn-small" onclick={useTemplateTiers}
			><RefreshCw size={16} aria-hidden="true" />Update tiers</button
		>
	</div>
{/if}

<div class="toolbar">
	<p class="muted hint">
		{#if selectedLabel}
			<strong>{selectedLabel}</strong> selected — choose where it goes, or press Esc.
		{:else}
			{#if coarsePointer}
				Hold an item to drag it, or tap it and then tap “Place in …”.
			{:else}
				Drag items into tiers, or tap an item and then tap “Place in …”.
			{/if}
		{/if}
	</p>
	<div class="row">
		<button
			type="button"
			class="btn btn-secondary btn-small"
			aria-expanded={showTierSettings}
			onclick={() => (showTierSettings = !showTierSettings)}
		>
			{showTierSettings ? "Done editing tiers" : "Edit tiers"}
		</button>
		<button type="button" class="btn btn-secondary btn-small" onclick={resetAll}
			>Reset</button
		>
	</div>
</div>

<!-- Phones: what's selected stays in view while scrolling to a tier -->
{#if selectedId}
	{@const item = byId.get(selectedId)}
	{#if item}
		<div class="selected-banner" role="status">
			{#if item.image_path}<img src={imageUrl(item.image_path)} alt="" />{/if}
			<span
				><strong>{item.label}</strong> selected. Tap a tier to place it.</span
			>
			<button
				type="button"
				class="icon-button"
				aria-label="Cancel"
				onclick={() => (selectedId = null)}><X size={16} /></button
			>
		</div>
	{/if}
{/if}

{#if showTierSettings}
	<div class="card tier-settings">
		<TierControls bind:tiers onremove={onTierRemoved} />
	</div>
{/if}

<div class="board-layout">
	<div class="board-col">
		<div class="tier-board">
			{#each tiers as tier (tier.id)}
				<div class="tier-row">
					<TierLabel {tier} />
					<div
						class="tier-items drop-zone"
						data-zone={tier.id}
						class:over={hoverZone === tier.id}
						role="list"
						aria-label="Tier {tier.label}"
						ondragover={(e) => onZoneDragOver(e, tier.id)}
						ondragleave={(e) => onZoneDragLeave(e, tier.id)}
						ondrop={(e) => onZoneDrop(e, tier.id)}
					>
						{#each placements[tier.id] ?? [] as id (id)}
							{@render tile(id, tier.id)}
						{/each}
						{@render dropLine(tier.id)}
						{@render placeHere(tier.id, tier.label)}
					</div>
				</div>
			{/each}
		</div>
		{#if unrankableLabel}
			<div class="unrankable-row">
				<UnrankableLabel label={unrankableLabel} />
				<div
					class="tier-items drop-zone unrankable-items"
					data-zone={UNRANKABLE}
					class:over={hoverZone === UNRANKABLE}
					role="list"
					aria-label="{unrankableLabel}: doesn’t count in the verdict"
					ondragover={(e) => onZoneDragOver(e, UNRANKABLE)}
					ondragleave={(e) => onZoneDragLeave(e, UNRANKABLE)}
					ondrop={(e) => onZoneDrop(e, UNRANKABLE)}
				>
					{#each placements[UNRANKABLE] ?? [] as id (id)}
						{@render tile(id, UNRANKABLE)}
					{/each}
					{@render dropLine(UNRANKABLE)}
					{@render placeHere(UNRANKABLE, unrankableLabel)}
					{#if !placements[UNRANKABLE]?.length && !selectedId}
						<span class="muted unrankable-hint"
							>Doesn’t count in the verdict</span
						>
					{/if}
				</div>
			</div>
		{/if}
	</div>

	<div
		class="pool-wrap"
		bind:this={poolWrap}
		style:--tray-h={trayHeight ? `${trayHeight}px` : null}
	>
		<button
			type="button"
			class="tray-handle"
			aria-label="Drag to make the items to rank bigger or smaller"
			onpointerdown={onHandlePointerDown}
		></button>
		<div class="pool-head">
			<h3>Items to rank <span class="muted">({pool.length})</span></h3>
			<div class="sort" role="group" aria-label="Sort the items to rank">
				<button
					type="button"
					aria-pressed={!sortAz}
					onclick={() => (sortAz = false)}>As added</button
				>
				<button
					type="button"
					aria-pressed={sortAz}
					onclick={() => (sortAz = true)}>A–Z</button
				>
			</div>
		</div>
		<div
			class="tier-items drop-zone pool"
			data-zone={POOL}
			class:over={hoverZone === POOL}
			role="list"
			aria-label="Unranked items"
			ondragover={(e) => onZoneDragOver(e, POOL)}
			ondragleave={(e) => onZoneDragLeave(e, POOL)}
			ondrop={(e) => onZoneDrop(e, POOL)}
		>
			{#each shownPool as id (id)}
				{@render tile(id, POOL)}
			{:else}
				{#if !selectedId}<p class="muted all-done">
						Everything is ranked 🎉
					</p>{/if}
			{/each}
			{@render placeHere(POOL, "unranked")}
		</div>
	</div>
</div>

{#if ghost}
	{@const item = byId.get(ghost.id)}
	{#if item}
		<div
			class="item-tile touch-ghost"
			aria-hidden="true"
			style:left="{ghost.x}px"
			style:top="{ghost.y}px"
		>
			<ItemTile {item} />
		</div>
	{/if}
{/if}

<style>
	.tiers-changed {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-bottom: 16px;
		padding: 14px 16px;
		border-radius: var(--radius);
		border: 2px solid var(--accent);
		background: var(--surface);
	}
	.tiers-changed-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background: rgb(240 93 94 / 0.15);
		color: var(--accent);
	}
	.tiers-changed-text {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 2px;
		font-size: 0.875rem;
		line-height: 1.45;
	}
	.tiers-changed-text strong {
		font-size: 0.9375rem;
	}
	.tiers-changed .btn {
		flex: none;
		gap: 6px;
	}
	@media (max-width: 560px) {
		.tiers-changed {
			flex-wrap: wrap;
			align-items: flex-start;
			padding: 14px;
		}
		.tiers-changed .btn {
			flex: 1 1 100%;
		}
	}
	.toolbar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 12px;
	}
	.hint {
		margin: 0;
	}
	.tier-settings {
		margin-bottom: 16px;
		max-width: 520px;
	}
	.tier-board {
		display: grid;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		overflow: hidden;
		background: var(--surface);
	}
	.tier-row {
		display: grid;
		grid-template-columns: 104px 1fr;
		min-height: 88px;
		border-bottom: 1px solid var(--line);
	}
	.tier-row:last-child {
		border-bottom: none;
	}
	.board-col {
		min-width: 0;
	}
	.unrankable-row {
		display: grid;
		grid-template-columns: 104px 1fr;
		gap: 4px;
		margin-top: 8px;
		padding: 4px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface-deep);
	}
	.unrankable-items {
		min-height: 80px;
		padding: 0;
	}
	.unrankable-items .editor-tile {
		filter: grayscale(0.6);
		opacity: 0.8;
	}
	.unrankable-hint {
		align-self: center;
		padding-left: 8px;
		font-size: 0.875rem;
	}
	.tier-items {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		padding: 4px;
		align-content: flex-start;
		min-height: 88px;
	}
	.drop-zone {
		position: relative;
		transition: background 0.1s ease;
	}
	/* The insertion line: where the dragged item will land */
	.drop-line {
		position: absolute;
		width: 4px;
		margin-left: -2px;
		border-radius: 2px;
		background: var(--focus);
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--focus) 30%, transparent);
		pointer-events: none;
		z-index: 2;
	}
	.drop-line::before,
	.drop-line::after {
		content: "";
		position: absolute;
		left: -3px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--focus);
	}
	.drop-line::before {
		top: -5px;
	}
	.drop-line::after {
		bottom: -5px;
	}
	.drop-zone.over {
		background: color-mix(in srgb, var(--focus) 10%, transparent);
	}
	.pool-wrap {
		margin-top: 24px;
	}
	.pool-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 8px;
	}
	.pool-head h3 {
		margin: 0;
		font-size: 1rem;
	}
	.sort {
		flex: none;
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--line);
		border-radius: 999px;
	}
	.sort button {
		min-height: 28px;
		padding: 0 12px;
		border: none;
		border-radius: 999px;
		background: transparent;
		color: var(--ink-soft);
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 600;
		cursor: pointer;
	}
	.sort button[aria-pressed="true"] {
		background: var(--surface-2);
		color: var(--ink);
	}
	.pool {
		border: 2px dashed var(--line);
		border-radius: var(--radius);
		padding: 8px;
	}
	.tray-handle {
		display: none;
	}
	/* Desktop: the items to rank sit beside the tiers and stay on screen */
	@media (min-width: 901px) {
		.board-layout {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 360px;
			gap: 16px;
			align-items: start;
		}
		.pool-wrap {
			position: sticky;
			top: 80px;
			display: flex;
			flex-direction: column;
			max-height: calc(100vh - 96px - var(--save-bar-h, 0px));
			margin-top: 0;
			padding: 12px;
			border-radius: var(--radius);
			background: var(--surface);
			box-sizing: border-box;
		}
		/* Always 4 across, whatever the scrollbar takes */
		.pool {
			flex: 1 1 auto;
			min-height: 120px;
			overflow-y: auto;
			border: none;
			padding: 0;
		}
		.pool .editor-tile {
			flex: 0 0 calc((100% - 12px) / 4);
			width: auto;
			height: auto;
			aspect-ratio: 1;
		}
		.pool .place-here {
			flex: 1 1 100%;
			width: auto;
		}
	}
	/* Phones and tablets: a tray docked at the bottom, above the save bar */
	@media (max-width: 900px) {
		.pool-wrap {
			position: sticky;
			bottom: var(--save-bar-h, 0px);
			z-index: 4;
			margin: 16px calc(50% - 50vw) 0;
			padding: 4px calc(50vw - 50%) 10px;
			border-top: 1px solid var(--line);
			border-radius: 16px 16px 0 0;
			background: var(--surface-deep);
			box-shadow: 0 -12px 30px rgb(0 0 0 / 0.35);
		}
		.tray-handle {
			display: block;
			width: 100%;
			height: 22px;
			padding: 0;
			border: none;
			background: transparent;
			cursor: ns-resize;
			touch-action: none;
		}
		.tray-handle::before {
			content: "";
			display: block;
			width: 40px;
			height: 4px;
			margin: 0 auto;
			border-radius: 2px;
			background: var(--ink-soft);
			opacity: 0.5;
		}
		.pool {
			/* Two rows of items to start with */
			height: var(--tray-h, calc(2 * 80px + 4px));
			overflow-y: auto;
			overscroll-behavior: contain;
			align-content: flex-start;
			border: none;
			padding: 0;
		}
	}
	.all-done {
		margin: auto;
		padding: 16px;
	}

	.editor-tile {
		cursor: grab;
		font: inherit;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--ink);
	}
	.editor-tile:active {
		cursor: grabbing;
	}
	.editor-tile.dragging {
		opacity: 0.35;
	}
	/* Phones: no long-press menu or text selection on items, and no double-tap zoom delay */
	.editor-tile {
		-webkit-touch-callout: none;
		-webkit-user-select: none;
		user-select: none;
		touch-action: manipulation;
	}
	.touch-ghost {
		position: fixed;
		z-index: 300;
		pointer-events: none;
		/* Sit above the finger so the finger doesn't cover it */
		transform: translate(-50%, -115%) scale(1.1);
		box-shadow: 0 12px 28px -8px rgba(0, 0, 0, 0.5);
		outline: 3px solid var(--focus);
	}
	.editor-tile.selected {
		outline: 3px solid var(--focus);
		outline-offset: 1px;
	}

	.place-here {
		width: 80px;
		height: 80px;
		border-radius: var(--radius-small);
		border: 2px dashed var(--focus);
		background: color-mix(in srgb, var(--focus) 8%, transparent);
		color: var(--focus);
		font: inherit;
		font-size: 0.75rem;
		font-weight: 600;
		cursor: pointer;
		padding: 4px;
	}

	.selected-banner,
	.place-short {
		display: none;
	}
	@media (max-width: 560px) {
		/* Floats over the page instead of taking room, so nothing jumps when it shows
		   or hides (e.g. when a selected item gets picked up and dragged) */
		.selected-banner {
			position: fixed;
			top: 72px;
			left: 16px;
			right: 16px;
			z-index: 20;
			display: flex;
			align-items: center;
			gap: 10px;
			box-shadow: var(--shadow);
			padding: 10px 12px;
			border: 2px solid var(--accent);
			border-radius: var(--radius);
			background: var(--surface);
			font-size: 0.875rem;
		}
		.selected-banner img {
			flex: none;
			width: 40px;
			height: 40px;
			border-radius: var(--radius-small);
			object-fit: cover;
		}
		.selected-banner span {
			flex: 1;
		}
		/* The rest of the row is the tap target */
		.place-here {
			flex: 1 1 64px;
			width: auto;
			min-width: 64px;
			text-align: start;
			padding-inline: 10px;
		}
		.place-long {
			display: none;
		}
		.place-short {
			display: inline;
		}
		.tier-row {
			grid-template-columns: 76px 1fr;
			min-height: 72px;
		}
		.unrankable-row {
			grid-template-columns: 72px 1fr;
		}
		.unrankable-items {
			min-height: 64px;
		}
		.tier-items {
			min-height: 72px;
		}
		.place-here {
			height: 64px;
		}
		.pool {
			height: var(--tray-h, calc(2 * 64px + 4px));
		}
	}
</style>
