<script lang="ts">
	import Logo from "./Logo.svelte";
	import type { Snippet } from "svelte";

	/** The account pages: a welcome panel on the left on wide screens, the form on the right. */
	let { children }: { children: Snippet } = $props();

	const rows: [string, number][] = [
		["var(--tier-s)", 3],
		["var(--tier-a)", 4],
		["var(--tier-b)", 2],
		["var(--tier-c)", 3],
		["var(--tier-d)", 1]
	];
	const LABELS = ["S", "A", "B", "C", "D"];
	// Stand-ins for item pictures: soft colours, so the board reads as a filled-in tier list
	const HUES = [12, 198, 145, 38, 265, 330, 172, 90, 220, 300, 55, 20, 240];
</script>

<div class="auth-layout">
	<div class="welcome" aria-hidden="true">
		<Logo size={48} />
		<strong>Rank anything.<br />Hear everyone out.</strong>
		<span class="muted"
			>Make tier lists, brackets and blind rankings, and see what everyone else
			thinks.</span
		>
		<span class="board">
			{#each rows as [color, n], r (r)}
				<span class="row">
					<span class="label" style:background={color}>{LABELS[r]}</span>
					{#each Array(n) as _, i (i)}<span
							class="tile"
							style:--h={HUES[(r * 4 + i) % HUES.length]}
						></span>{/each}
				</span>
			{/each}
		</span>
	</div>
	<div class="form-side">
		{@render children()}
	</div>
</div>

<style>
	.auth-layout {
		display: grid;
		grid-template-columns: 1.1fr 1fr;
		gap: 24px;
		align-items: stretch;
	}
	.welcome {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 24px;
		padding: 48px;
		border-radius: 20px;
		background: var(--surface);
	}
	.welcome strong {
		font-family: var(--font-display);
		font-weight: 800;
		font-size: 3rem;
		line-height: 1;
		letter-spacing: -0.02em;
	}
	.welcome .muted {
		max-width: 380px;
		font-size: 1.0625rem;
	}
	.board {
		display: grid;
		gap: 6px;
	}
	.row {
		display: flex;
		gap: 6px;
	}
	.label,
	.tile {
		width: 56px;
		height: 56px;
		border-radius: 8px;
	}
	.label {
		display: grid;
		place-items: center;
		color: #14161c;
		font-family: var(--font-display);
		font-weight: 800;
		font-size: 1.375rem;
	}
	.tile {
		background:
			radial-gradient(
				circle at 30% 30%,
				hsl(var(--h) 70% 72%) 0 18%,
				transparent 19%
			),
			linear-gradient(145deg, hsl(var(--h) 45% 46%), hsl(var(--h) 50% 30%));
	}
	.form-side {
		display: grid;
		align-content: center;
		padding: 24px 32px;
	}
	.form-side :global(.auth) {
		width: 100%;
		max-width: 440px;
		margin: 0;
	}
	@media (max-width: 860px) {
		.auth-layout {
			grid-template-columns: 1fr;
		}
		.welcome {
			display: none;
		}
		.form-side {
			padding: 0;
		}
	}
</style>
