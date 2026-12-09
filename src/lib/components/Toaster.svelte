<script lang="ts">
	import X from "@lucide/svelte/icons/x";
	import { dismissToast, toasts, type ToastKind } from "$lib/toast.svelte";

	/** Stroke paths for each icon, drawn white inside the coloured circle (24×24 grid). */
	const ICONS: Record<ToastKind, string> = {
		success: "M5 12l5 5 9-10",
		info: "M12 11v5M12 7.5v.5",
		warning: "M12 7.5v5M12 16v.5",
		error: "M12 7.5v5M12 16v.5"
	};
</script>

<!-- Toasts sit in a fixed corner, so they're seen wherever the page is scrolled to -->
<div class="toaster" aria-live="polite" aria-atomic="false">
	{#each toasts as t (t.id)}
		<div
			class="toast toast-{t.kind}"
			role={t.kind === "error" || t.kind === "warning" ? "alert" : "status"}
		>
			<svg
				class="icon"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.4"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				{#if t.kind !== "success"}<circle cx="12" cy="12" r="9" />{/if}
				<path d={ICONS[t.kind]} />
			</svg>
			<div class="text">
				<p class="title">{t.title}</p>
				<p class="message">
					{t.message}{#if t.link}{" "}
						<a href={t.link.href} onclick={() => dismissToast(t.id)}
							>{t.link.label}</a
						>{/if}
				</p>
			</div>
			<button
				type="button"
				class="close"
				onclick={() => dismissToast(t.id)}
				aria-label="Dismiss"><X size={16} aria-hidden="true" /></button
			>
		</div>
	{/each}
</div>

<style>
	.toaster {
		position: fixed;
		right: 16px;
		bottom: 16px;
		z-index: 100;
		display: grid;
		gap: 10px;
		width: min(380px, calc(100vw - 32px));
	}
	.toast {
		--tone: var(--info);
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 10px 14px 16px;
		border-radius: var(--radius);
		border: 1px solid var(--surface-3);
		background: var(--surface-2);
		color: var(--ink);
		box-shadow: 0 10px 30px rgb(0 0 0 / 0.4);
		animation: fade-in 0.2s ease-out;
	}
	.toast-success {
		--tone: var(--success);
	}
	.toast-warning {
		--tone: var(--tier-b);
	}
	.toast-error {
		--tone: var(--danger);
	}
	.icon {
		flex: none;
		width: 22px;
		height: 22px;
		color: var(--tone);
	}
	.text {
		flex: 1;
		min-width: 0;
	}
	.title {
		margin: 0;
		font-weight: 700;
		line-height: 1.3;
	}
	.message {
		margin: 2px 0 0;
		color: #c9c9cf;
		font-size: 0.875rem;
		line-height: 1.4;
		overflow-wrap: anywhere;
	}
	.message a {
		color: var(--ink);
		font-weight: 600;
	}
	.close {
		flex: none;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border: none;
		border-radius: 50%;
		background: none;
		color: var(--ink-soft);
		font: inherit;
		cursor: pointer;
	}
	.close:hover {
		background: var(--surface-3);
		color: var(--ink);
	}
	@media (max-width: 560px) {
		/* Above the sticky bars at the bottom of the forms */
		.toaster {
			left: 16px;
			right: 16px;
			bottom: 92px;
			width: auto;
		}
	}
	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.toast {
			animation: none;
		}
	}
</style>
