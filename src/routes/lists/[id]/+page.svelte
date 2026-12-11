<script lang="ts">
	import ReportButton from "$lib/components/ReportButton.svelte";
	import HiddenNotice from "$lib/components/HiddenNotice.svelte";
	import { enhance } from "$app/forms";
	import { page } from "$app/state";
	import Avatar from "$lib/components/Avatar.svelte";
	import ExportImage from "$lib/components/ExportImage.svelte";
	import HotTakes from "$lib/components/HotTakes.svelte";
	import SocialMeta from "$lib/components/SocialMeta.svelte";
	import TierListView from "$lib/components/TierListView.svelte";
	import BracketView from "$lib/components/BracketView.svelte";
	import BlindView from "$lib/components/BlindView.svelte";
	import KothView from "$lib/components/KothView.svelte";
	import KothHotTakes from "$lib/components/KothHotTakes.svelte";
	import ReignTimeline from "$lib/components/ReignTimeline.svelte";
	import { savedRun } from "$lib/koth";
	import { kothExtras } from "$lib/exportImage";
	import ConfirmDialog from "$lib/components/ConfirmDialog.svelte";
	import ReplayDialog from "$lib/components/ReplayDialog.svelte";
	import Trophy from "@lucide/svelte/icons/trophy";
	import ArrowLeft from "@lucide/svelte/icons/arrow-left";
	import GitFork from "@lucide/svelte/icons/git-fork";
	import RoundPanel from "$lib/components/RoundPanel.svelte";
	import { afterNavigate, pushState, replaceState } from "$app/navigation";
	import { toast } from "$lib/toast.svelte";
	import { toastFailure } from "$lib/formErrors.svelte";
	import { timeAgo } from "$lib/time";
	import { formatNoun } from "$lib/formats";
	import { champion, matches, roundName } from "$lib/bracket";
	import { visibilityChip } from "$lib/visibility";
	import { imageUrl } from "$lib/images";
	import type { PageData } from "./$types";
	import type { TemplateItem } from "$lib/types";

	let { data }: { data: PageData } = $props();

	const isOwner = $derived(data.user?.id === data.list.owner_id);
	const justSaved = $derived(page.url.searchParams.has("saved"));
	/** "today" etc. when the ranking was changed on a later day than it was made. */
	const edited = $derived.by(() => {
		const made = timeAgo(data.list.created_at);
		const changed = timeAgo(data.list.updated_at);
		return changed !== made ? changed : null;
	});
	const chip = $derived(visibilityChip(data.list.visibility));
	const author = $derived(data.list.profiles?.username ?? "Someone");
	const isBracket = $derived(
		data.template.format === "bracket" && !!data.template.bracket_seed
	);
	const isBlind = $derived(data.template.format === "blind");
	const kothRun = $derived(
		data.template.format === "koth" ? savedRun(data.list) : null
	);
	const isKoth = $derived(data.template.format === "koth");
	const listNoun = $derived(formatNoun(data.template.format));
	const isQuickOwner = $derived(isOwner && !!data.template.is_quick);
	let makingTemplate = $state(false);
	let replayDialog = $state<ReturnType<typeof ReplayDialog>>();

	// Once, after "Make it a template": the param goes so a reload doesn't show it again
	afterNavigate(() => {
		if (!isOwner || !page.url.searchParams.has("made")) return;
		toast(
			`${data.template.title} is public now, so anyone can find and rank it.`,
			"success",
			10000,
			"Template created",
			{ label: "Edit details", href: `/templates/${data.template.id}/edit` }
		);
		const url = new URL(page.url);
		url.searchParams.delete("made");
		// The router isn't ready yet while the page first loads
		setTimeout(() => replaceState(url, page.state));
	});
	let deleteForm = $state<HTMLFormElement>();
	let deleteDialog = $state<ReturnType<typeof ConfirmDialog>>();
	let deleteConfirmed = false;
	const noun = $derived(
		isBracket
			? "bracket"
			: isBlind
				? "blind ranking"
				: isKoth
					? "king of the hill"
					: "ranking"
	);
	const blindSlots = $derived(isBlind ? (data.list.picks ?? []) : []);
	const shareButton = "Share";
	const championItem = $derived.by(() => {
		const id = isBracket && data.list.picks ? champion(data.list.picks) : null;
		return id ? (data.items.find((i) => i.id === id) ?? null) : null;
	});
	let screenRound = $state(0);

	/** The champion's road: who it beat in which round. */
	const road = $derived.by(() => {
		const seed = data.template.bracket_seed;
		const winner = championItem?.id;
		if (!isBracket || !seed || !winner || !data.list.picks) return [];
		return matches(seed, data.list.picks)
			.filter((m) => !m.bye && m.winner === winner)
			.map((m) => ({
				index: m.index,
				beat: data.items.find((i) => i.id === (m.a === winner ? m.b : m.a)),
				round: roundName(seed.length, m.round)
			}));
	});
	const championLabel = $derived(
		isBracket && data.list.picks
			? data.items.find((i) => i.id === champion(data.list.picks!))?.label
			: null
	);
	const rankedCount = $derived(
		new Set(Object.values(data.list.placements).flat()).size
	);
	const exportOptions = $derived({
		title: data.list.title,
		author,
		templateTitle: data.template.title,
		tiers: data.list.tiers,
		placements: data.list.placements,
		items: data.items,
		link: `${page.url.host}/lists/${data.list.id}`,
		bracket:
			isBracket && data.template.bracket_seed
				? { seed: data.template.bracket_seed, picks: data.list.picks ?? [] }
				: undefined,
		blind: isBlind ? { slots: blindSlots } : undefined,
		koth: kothRun
			? { run: kothRun, reigns: true, takes: data.kothTakes }
			: undefined,
		hotTakes: data.hotTakes?.length
			? {
					heading: `${author}’s hottest takes`,
					who: author,
					rows: data.hotTakes.flatMap((take) => {
						const item = data.items.find((i) => i.id === take.itemId);
						return item
							? [
									{
										item,
										mine: take.mine,
										others: take.others,
										higher: take.diff > 0
									}
								]
							: [];
					})
				}
			: undefined
	});
	const itemHref = (itemId: string) => `/lists/${data.list.id}/items/${itemId}`;
</script>

<SocialMeta
	title={data.list.title}
	noindex={data.list.visibility !== "public" ||
		data.template.visibility !== "public"}
	description={isBracket
		? `${author}’s champion of “${data.template.title}”: ${championLabel ?? "?"}. Do you agree? Fill out your own bracket and compare.`
		: isBlind
			? `${author}’s blind top ${blindSlots.length} of “${data.template.title}”, with #1: ${data.items.find((i) => i.id === blindSlots[0])?.label ?? "?"}. Could you do better without knowing what’s next?`
			: isKoth
				? `${author}’s king of the hill of “${data.template.title}”: ${data.items.find((i) => i.id === data.list.picks?.at(-1))?.label ?? "?"}. Would it survive your challengers?`
				: `${author} ranked ${rankedCount} ${rankedCount === 1 ? "item" : "items"} from “${data.template.title}”. Do you agree? Make your own ranking and compare.`}
/>

<header class="band band-top head-band">
	<div class="head">
		<div>
			<!-- Everything on one line if it fits; if not, all but the template link moves down -->
			<div class="crumbs-clip">
				<p class="muted crumbs">
					<span class="seg"
						><a
							class="back-link"
							href="/templates/{data.template.id}"
							title={data.template.title}>← {data.template.title}</a
						></span
					><span class="seg"
						><Avatar
							name={data.list.profiles?.username}
							path={data.list.profiles?.avatar_path}
							size={26}
						/><strong class="who"
							>{data.list.profiles?.username ?? "someone"}</strong
						><span class="nowrap">· ranked {timeAgo(data.list.created_at)}</span
						>{#if edited}<span class="nowrap">· edited {edited}</span
							>{/if}{#if chip}<span class="chip nowrap">{chip}</span>{/if}</span
					>
				</p>
			</div>
			<h1>{data.list.title}</h1>
		</div>
		<div class="row">
			<ExportImage
				options={exportOptions}
				optional={!isBracket && !isBlind && data.hotTakes?.length
					? { key: "hotTakes", label: "Include hot takes" }
					: null}
				shareUrl={data.list.visibility === "private"
					? null
					: `${page.url.origin}/lists/${data.list.id}`}
				noLinkHint={isOwner
					? "This list is private. Edit it to share a link."
					: ""}
				extras={kothRun ? kothExtras(data.kothTakes.length > 0) : []}
			/>
			{#if !isOwner}
				<ReportButton
					kind="list"
					id={data.list.id}
					title={data.list.title}
					loggedIn={!!data.user}
					variant="small"
				/>
			{/if}
			{#if isOwner}
				<a class="btn btn-secondary btn-small" href="/lists/{data.list.id}/edit"
					>Edit</a
				>
				<form
					bind:this={deleteForm}
					method="POST"
					action="?/delete"
					use:enhance={({ cancel }) => {
						if (!deleteConfirmed) {
							cancel();
							deleteDialog?.open();
						}
						deleteConfirmed = false;
					}}
				>
					<button class="btn btn-danger btn-small" type="submit">Delete</button>
				</form>
				<ConfirmDialog
					bind:this={deleteDialog}
					title="Delete this {listNoun}?"
					message="“{data.list.title}” is deleted for good."
					confirmLabel="Delete"
					cancelLabel="Keep it"
					danger
					onconfirm={() => {
						deleteConfirmed = true;
						deleteForm?.requestSubmit();
					}}
				/>
			{/if}
		</div>
	</div>
</header>

{#if data.list.hidden_at && isOwner}
	<HiddenNotice {noun} />
{/if}

{#if justSaved}
	<p class="form-success">
		{#if data.list.visibility === "public"}
			Saved! Use “{shareButton}” to send it to others. Your {noun} also shows on the
			template page.
		{:else if data.list.visibility === "unlisted"}
			Saved! Only people you send the link to can see this {noun}. Use “{shareButton}”
			to send it to them.
		{:else}
			Saved as private. Only you can see it. Edit it to share it.
		{/if}
	</p>
{/if}

{#snippet championCard(championItem: TemplateItem, where: string)}
	{@const src = imageUrl(
		championItem.full_image_path ?? championItem.image_path
	)}
	<section class="card champion {where}" aria-label="Champion">
		<span class="trophy" aria-hidden="true"><Trophy /></span>
		<p class="muted">
			{data.isOwner ? "Your" : `${author}’s`} champion
		</p>
		<a
			class="champion-pic"
			href={itemHref(championItem.id)}
			aria-label="{championItem.label}: view full size"
			>{#if src}<img {src} alt="" />{:else}<span class="champion-text"
					>{championItem.label}</span
				>{/if}</a
		>
		<h2>{championItem.label}</h2>
	</section>
	{#if where === "phone-only"}
		<button
			type="button"
			class="btn btn-secondary see-whole"
			onclick={() => pushState("", { bracketScreen: true })}
			><GitFork size={18} aria-hidden="true" /> See the whole bracket</button
		>
	{/if}
	{#if road.length}
		<section class="card road {where}" aria-labelledby="road-{where}">
			<h3 class="muted" id="road-{where}">How it got there</h3>
			<ul>
				{#each road as step (step.index)}
					{@const pic = imageUrl(step.beat?.image_path ?? null)}
					<li>
						<span class="road-pic"
							>{#if pic}<img src={pic} alt="" loading="lazy" />{/if}</span
						>
						<strong>beat {step.beat?.label ?? "?"}</strong>
						<span class="muted">{step.round}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/snippet}

<div class="layout" class:wide={isBlind}>
	<div class="main">
		{#if isBracket && data.template.bracket_seed}
			<!-- Like the finished bracket: the bracket here, the champion beside it
			     (on phones above it) -->
			{#if championItem}{@render championCard(championItem, "phone-only")}{/if}
			<!-- Phones: the whole bracket opens as its own screen, one round at a time -->
			{#if page.state.bracketScreen}
				<div
					class="bracket-screen"
					role="dialog"
					aria-modal="true"
					aria-labelledby="bracket-screen-heading"
				>
					<div class="container">
						<button
							type="button"
							class="screen-back link-button"
							onclick={() => history.back()}
							><ArrowLeft size={16} /> {data.list.title}</button
						>
						<h2 id="bracket-screen-heading">
							{data.isOwner ? "Your" : `${author}’s`} bracket
						</h2>
						{#if championItem}
							{@const src = imageUrl(championItem.image_path)}
							<a class="screen-champion" href={itemHref(championItem.id)}>
								<span class="screen-pic"
									>{#if src}<img {src} alt="" />{/if}</span
								>
								<span class="screen-champion-text">
									<span class="muted">Champion</span>
									<strong>{championItem.label}</strong>
								</span>
							</a>
						{/if}
						<RoundPanel
							all={matches(data.template.bracket_seed, data.list.picks ?? [])}
							items={data.items}
							bind:round={screenRound}
							{itemHref}
						/>
						<p class="muted screen-hint">
							Tap an item to see its picture. Use the arrows for the other
							rounds.
						</p>
					</div>
				</div>
			{/if}
			<section class="card bracket-card" aria-labelledby="bracket-heading">
				<h2 id="bracket-heading">
					{data.isOwner ? "Your" : `${author}’s`} bracket
				</h2>
				<BracketView
					seed={data.template.bracket_seed}
					picks={data.list.picks ?? []}
					items={data.items}
					{itemHref}
					showChampion={false}
				/>
			</section>
		{:else if isBlind}
			<BlindView slots={blindSlots} items={data.items} {itemHref} />
		{:else if isKoth}
			{#if kothRun}
				<!-- Phones: the king first -->
				<div class="phone-only">
					<KothView
						run={kothRun}
						items={data.items}
						label="{data.isOwner ? 'Your' : `${author}’s`} king of the hill"
						{itemHref}
					/>
				</div>
				<div class="koth-main">
					<ReignTimeline run={kothRun} items={data.items} {itemHref} />
					<KothHotTakes
						status={data.hotTakesState}
						takes={data.kothTakes}
						items={data.items}
						whose={author}
						isOwner={data.isOwner}
						rankHref="/templates/{data.template.id}/rank"
					/>
				</div>
			{/if}
		{:else}
			<TierListView
				tiers={data.list.tiers}
				placements={data.list.placements}
				items={data.items}
				showUnranked
				large
				{itemHref}
			/>
		{/if}
		<!-- Under the board, so the main column and the side column start level -->
		<p class="muted tip">Click an item to see its picture in full size.</p>
	</div>

	<aside class="side">
		{#if isBracket && championItem}{@render championCard(
				championItem,
				"desk-only"
			)}{/if}
		{#if kothRun}
			<div class="desk-only">
				<KothView
					run={kothRun}
					items={data.items}
					label="{data.isOwner ? 'Your' : `${author}’s`} king of the hill"
					{itemHref}
				/>
			</div>
		{/if}
		{#if !isBracket && !isBlind && !isKoth}
			<HotTakes
				status={data.hotTakesState}
				takes={data.hotTakes}
				items={data.items}
				whose={data.list.profiles?.username ?? "this person"}
				isOwner={data.isOwner}
				rankHref="/templates/{data.template.id}/rank"
			/>
		{/if}

		{#if isQuickOwner}
			<section class="from make" aria-labelledby="make-title">
				<span class="from-label">Quick {listNoun}</span>
				{@render strip()}
				<div>
					<strong class="make-title" id="make-title">Let others rank it</strong>
					<p class="muted small make-text">
						Turn it into a public template. It shows up in browse, and your {noun}
						becomes its first one.
					</p>
				</div>
				<form
					method="POST"
					action="?/makeTemplate"
					use:enhance={() => {
						makingTemplate = true;
						return async ({ result, update }) => {
							toastFailure(result);
							await update();
							makingTemplate = false;
						};
					}}
				>
					<button class="btn make-btn" type="submit" disabled={makingTemplate}
						>{makingTemplate ? "One moment…" : "Make it a template"}</button
					>
				</form>
			</section>
		{:else}
			<section class="from" aria-labelledby="from-title">
				<span class="from-label" id="from-title">Ranked from</span>
				<a class="from-link" href="/templates/{data.template.id}">
					{@render strip()}
					<strong>{data.template.title}</strong>
					<span class="muted small"
						>{data.items.length} items · {data.rankingCount}
						{isBracket
							? data.rankingCount === 1
								? "bracket"
								: "brackets"
							: isKoth
								? data.rankingCount === 1
									? "run"
									: "runs"
								: data.rankingCount === 1
									? "ranking"
									: "rankings"}</span
					>
				</a>
				{#if data.own && (isBlind || isKoth)}
					<button class="btn" type="button" onclick={() => replayDialog?.open()}
						>{isKoth ? "Play again" : "Try it again"}</button
					>
				{:else if data.own && data.own.id !== data.list.id}
					<a class="btn" href="/lists/{data.own.id}"
						>{isBracket ? "See my bracket" : "See my ranking"}</a
					>
				{:else if !data.own}
					<a class="btn" href="/templates/{data.template.id}/rank"
						>{isBracket
							? "Fill out my bracket"
							: isBlind
								? "Try it blind"
								: isKoth
									? "Play it myself"
									: "Make my ranking"}</a
					>
				{/if}
				<a class="see-all" href="/templates/{data.template.id}"
					>{isBracket
						? "See all brackets"
						: isBlind
							? "See all blind rankings"
							: isKoth
								? "See all runs"
								: "See all rankings"}</a
				>
			</section>
		{/if}
	</aside>
	{#snippet strip()}
		<span class="strip" aria-hidden="true">
			{#each data.items.slice(0, 4) as item (item.id)}
				{@const src = imageUrl(item.image_path)}
				<span class="cell"
					>{#if src}<img
							{src}
							alt=""
							loading="lazy"
						/>{:else}{item.label}{/if}</span
				>
			{/each}
		</span>
	{/snippet}
</div>

{#if data.own && (isBlind || isKoth)}
	<ReplayDialog
		bind:this={replayDialog}
		own={data.own}
		templateId={data.template.id}
		koth={isKoth}
	/>
{/if}

<style>
	.head-band {
		margin-bottom: 24px;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px 16px;
		flex-wrap: wrap;
		padding-block: 18px 20px;
	}
	.head > :first-child {
		flex: 1 1 320px;
		min-width: 0;
	}
	.head h1 {
		margin: 0;
		font-size: clamp(1.625rem, 4vw, 2.125rem);
	}
	.head form {
		margin: 0;
	}
	/* The "·" before each part hangs off the left edge, so a part that wraps starts clean */
	.crumbs-clip {
		overflow-x: clip;
		margin-bottom: 4px;
	}
	.crumbs {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		row-gap: 8px;
		margin: 0 0 0 -18px;
		font-size: 0.875rem;
	}
	.seg {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}
	.seg::before {
		content: "·";
		flex: none;
		width: 18px;
		margin-right: -6px;
		text-align: center;
	}
	.back-link,
	.who {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--ink);
	}
	.back-link {
		font-weight: 600;
		text-decoration: underline;
	}
	.nowrap {
		flex: none;
		white-space: nowrap;
	}
	.koth-main {
		display: grid;
		gap: 16px;
	}
	.tip {
		margin: 8px 0 0;
		font-size: 0.875rem;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 24px;
		align-items: start;
	}
	/* Brackets and blind rankings need the full width; the side cards go underneath */
	.bracket-card {
		display: block;
		min-width: 0;
		padding: 16px;
	}
	.bracket-card h2,
	.champion h2 {
		margin: 0 0 12px;
		font-family: var(--font-body);
		font-size: 1.0625rem;
		font-weight: 700;
		letter-spacing: 0;
	}
	.champion {
		display: grid;
		justify-items: center;
		gap: 8px;
		padding: 20px 16px;
		text-align: center;
	}
	.champion p,
	.champion h2 {
		margin: 0;
	}
	.champion h2 {
		font-family: var(--font-display);
		font-size: 1.625rem;
		font-weight: 800;
		overflow-wrap: anywhere;
	}
	.trophy {
		color: var(--accent);
		font-size: 1.75rem;
		line-height: 1;
	}
	.trophy :global(svg) {
		width: 1em;
		height: 1em;
	}
	.champion-pic {
		position: relative;
		display: grid;
		place-items: center;
		width: min(180px, 60vw);
		aspect-ratio: 1;
		border-radius: var(--radius);
		background: var(--surface-2);
		box-shadow: 0 0 0 3px var(--accent);
		overflow: hidden;
		color: inherit;
		text-decoration: none;
	}
	.champion-pic img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.road {
		display: grid;
		gap: 10px;
		padding: 14px 16px;
	}
	.road h3 {
		margin: 0;
		font-family: var(--font-body);
		font-size: 0.8125rem;
		font-weight: 600;
		letter-spacing: 0;
	}
	.road ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}
	.road li {
		display: grid;
		grid-template-columns: 36px minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		font-size: 0.875rem;
	}
	.road li .muted {
		font-size: 0.75rem;
	}
	.road-pic {
		position: relative;
		width: 36px;
		height: 36px;
		border-radius: 6px;
		overflow: hidden;
		background: var(--surface-2);
	}
	.road-pic img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.champion-text {
		padding: 8px;
		font-weight: 800;
	}
	.layout.wide {
		grid-template-columns: 1fr;
	}
	.layout.wide .side {
		grid-template-columns: minmax(0, 340px);
	}
	.main {
		min-width: 0;
	}
	.side {
		display: grid;
		gap: 16px;
	}
	.from {
		display: grid;
		gap: 12px;
		padding: 16px;
		border-radius: var(--radius);
		background: var(--surface);
	}
	.make {
		border: 2px solid var(--accent);
	}
	.make-title {
		font-size: 1.0625rem;
	}
	.make-text {
		margin: 4px 0 0;
		line-height: 1.45;
	}
	.make-btn {
		width: 100%;
	}
	.from-label {
		color: var(--ink-soft);
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.from-link {
		display: grid;
		gap: 2px;
		text-decoration: none;
	}
	.from-link strong {
		margin-top: 8px;
		font-size: 1.0625rem;
	}
	.strip {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 3px;
		height: 64px;
		border-radius: var(--radius-small);
		overflow: hidden;
	}
	.cell {
		position: relative;
		display: grid;
		place-items: center;
		padding: 2px;
		background: var(--badge);
		font-size: 0.625rem;
		font-weight: 600;
		text-align: center;
		overflow: hidden;
	}
	.cell img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.small {
		font-size: 0.875rem;
	}
	.see-all {
		justify-self: center;
		color: var(--ink-soft);
		font-size: 0.875rem;
	}
	.phone-only,
	.see-whole {
		display: none;
	}
	.see-whole {
		width: 100%;
		margin-bottom: 16px;
	}
	.bracket-screen {
		position: fixed;
		inset: 0;
		z-index: 50;
		overflow-y: auto;
		padding: 20px 0 40px;
		background: var(--bg);
	}
	.screen-back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 12px;
		color: var(--ink-soft);
	}
	.bracket-screen h2 {
		margin: 0 0 14px;
		font-size: 1.75rem;
	}
	.screen-champion {
		display: grid;
		grid-template-columns: 36px minmax(0, 1fr);
		align-items: center;
		gap: 12px;
		margin-bottom: 16px;
		padding: 12px;
		border-radius: 12px;
		border: 2px solid var(--accent);
		background: var(--surface);
		color: inherit;
		text-decoration: none;
	}
	.screen-pic {
		position: relative;
		width: 36px;
		height: 36px;
		border-radius: 6px;
		overflow: hidden;
		background: var(--surface-2);
	}
	.screen-pic img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.screen-champion-text {
		display: grid;
	}
	.screen-champion-text .muted {
		font-size: 0.75rem;
	}
	.screen-hint {
		margin: 12px 0 0;
		font-size: 0.8125rem;
	}
	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.desk-only {
			display: none;
		}
		.phone-only {
			display: grid;
			margin-bottom: 16px;
		}
		/* Phones: no sideways scrolling; the bracket opens round by round instead */
		.see-whole {
			display: inline-flex;
		}
		.bracket-card {
			display: none;
		}
	}
</style>
