<script lang="ts">
	import Check from "@lucide/svelte/icons/check";
	import X from "@lucide/svelte/icons/x";
	import { TIER_PRESETS, parseHex, textOn } from "$lib/tiers";

	let {
		value = $bindable(),
		label
	}: {
		value: string;
		label: string;
	} = $props();

	let trigger = $state<HTMLButtonElement>();
	let dialog = $state<HTMLDialogElement>();
	let sheet = $state(false);
	let position = $state("");
	let hex = $state("");
	const hexId = $props.id();

	const typed = $derived(parseHex(hex));
	const current = $derived(value.toLowerCase());

	function open() {
		if (!dialog || !trigger) return;
		hex = current.slice(1);
		sheet = matchMedia("(max-width: 560px)").matches;
		position = "";
		dialog.showModal();
		if (!sheet) place();
		dialog
			.querySelector<HTMLElement>('[aria-pressed="true"], .swatch')
			?.focus();
	}

	/** Puts the popover under the colour square, or above it when there's no room below. */
	function place() {
		if (!dialog || !trigger) return;
		const box = trigger.getBoundingClientRect();
		const { offsetWidth: w, offsetHeight: h } = dialog;
		const left = Math.max(8, Math.min(box.left, innerWidth - w - 8));
		let top = box.bottom + 8;
		if (top + h > innerHeight - 8) top = Math.max(8, box.top - h - 8);
		position = `left: ${left}px; top: ${top}px`;
	}

	function close() {
		dialog?.close();
	}

	function pick(color: string) {
		value = color;
		hex = color.slice(1);
	}

	function onHexInput() {
		if (typed) value = typed;
	}
</script>

<svelte:window
	onscroll={() => dialog?.open && !sheet && place()}
	onresize={() => dialog?.open && !sheet && place()}
/>

<button
	bind:this={trigger}
	class="trigger"
	type="button"
	style:background={value}
	onclick={open}
	aria-label="Colour for tier {label}"
	aria-haspopup="dialog"
></button>

<dialog
	bind:this={dialog}
	class="picker"
	class:sheet
	style={position}
	aria-label="Colour for tier {label}"
	onclick={(e) => e.target === dialog && close()}
	onclose={() => (hex = current.slice(1))}
>
	<div class="inner">
		<div class="head">
			<span
				class="preview"
				style:background={value}
				style:color={textOn(value)}
				class:short={label.length <= 3}>{label}</span
			>
			<button
				class="icon-button"
				type="button"
				onclick={close}
				aria-label="Close"><X size={16} aria-hidden="true" /></button
			>
		</div>
		{#each TIER_PRESETS as group (group.name)}
			<div class="group" role="group" aria-label={group.name}>
				<span class="group-name" aria-hidden="true">{group.name}</span>
				<div class="swatches">
					{#each group.colors as color (color)}
						<button
							class="swatch"
							type="button"
							style:background={color}
							aria-label={color}
							aria-pressed={current === color}
							onclick={() => pick(color)}
							>{#if current === color}<Check
									size={16}
									strokeWidth={3}
									color={textOn(color)}
									aria-hidden="true"
								/>{/if}</button
						>
					{/each}
				</div>
			</div>
		{/each}
		<div class="hex-row">
			<span
				class="hex-preview"
				style:background={typed ?? value}
				aria-hidden="true"
			></span>
			<label class="hex" class:invalid={hex !== "" && !typed}>
				<span aria-hidden="true">#</span>
				<input
					id={hexId}
					type="text"
					bind:value={hex}
					oninput={onHexInput}
					maxlength={7}
					autocomplete="off"
					autocapitalize="off"
					spellcheck="false"
					aria-label="Hex colour code"
					aria-invalid={hex !== "" && !typed}
				/>
			</label>
		</div>
		{#if sheet}
			<button class="btn done" type="button" onclick={close}>Done</button>
		{/if}
	</div>
</dialog>

<style>
	.trigger {
		width: 40px;
		height: 36px;
		padding: 0;
		border: 2px solid var(--bg);
		border-radius: 8px;
		box-shadow: 0 0 0 1px var(--line);
		cursor: pointer;
	}
	.trigger:focus-visible {
		outline: none;
		box-shadow:
			0 0 0 2px var(--bg),
			0 0 0 4px var(--focus);
	}
	.picker {
		position: fixed;
		inset: auto;
		width: 340px;
		margin: 0;
		padding: 0;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.picker::backdrop {
		background: transparent;
	}
	.picker.sheet {
		inset: auto 0 0;
		width: 100%;
		max-width: 100%;
		max-height: 90dvh;
		border: none;
		border-radius: 20px 20px 0 0;
	}
	.picker.sheet::backdrop {
		background: rgb(0 0 0 / 0.6);
	}
	.inner {
		display: grid;
		gap: 14px;
		padding: 16px;
	}
	.sheet .inner {
		padding: 14px 16px calc(20px + env(safe-area-inset-bottom));
	}
	.head {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.preview {
		flex: 1;
		min-width: 0;
		min-height: 56px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 8px 14px;
		border-radius: var(--radius-small);
		font-size: 0.9375rem;
		font-weight: 800;
		line-height: 1.25;
		text-align: center;
		overflow-wrap: anywhere;
	}
	.preview.short {
		font-size: 1.375rem;
	}
	.group {
		display: grid;
		gap: 8px;
	}
	.group-name {
		color: var(--ink-soft);
		font-size: 0.75rem;
		font-weight: 600;
	}
	.swatches {
		display: grid;
		grid-template-columns: repeat(9, 1fr);
		gap: 8px;
	}
	.swatch {
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		padding: 0;
		border: none;
		border-radius: 7px;
		box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.16);
		cursor: pointer;
	}
	.swatch[aria-pressed="true"] {
		box-shadow:
			0 0 0 2px var(--surface),
			0 0 0 4px var(--ink);
	}
	.swatch:focus-visible {
		outline: none;
		box-shadow:
			0 0 0 2px var(--surface),
			0 0 0 4px var(--focus);
	}
	.hex-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.hex-preview {
		flex: none;
		width: 40px;
		height: 40px;
		border: 2px solid var(--bg);
		border-radius: 8px;
		box-shadow: 0 0 0 1px var(--line);
		box-sizing: border-box;
	}
	.hex {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 2px;
		height: 40px;
		padding: 0 12px;
		border: 2px solid var(--line);
		border-radius: 8px;
		background: var(--bg);
		font-family: ui-monospace, Menlo, Consolas, monospace;
		box-sizing: border-box;
	}
	.hex span {
		color: var(--ink-soft);
	}
	.hex:focus-within {
		border-color: var(--focus);
	}
	.hex.invalid {
		border-color: var(--danger-strong);
	}
	.hex input {
		flex: 1;
		min-width: 0;
		min-height: 0;
		padding: 0;
		border: none;
		background: none;
		color: var(--ink);
		font: inherit;
		font-size: 1rem;
		outline: none;
	}
	.done {
		width: 100%;
	}
</style>
