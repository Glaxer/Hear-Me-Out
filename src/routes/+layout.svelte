<script lang="ts">
	// The site's fonts, served from our own domain (no requests to Google).
	// Bricolage with its "optical size" axis, so big headings get the tighter display cut.
	import "@fontsource-variable/bricolage-grotesque/opsz.css";
	import "@fontsource-variable/inter";
	import "../app.css";
	import { env } from "$env/dynamic/public";
	import { afterNavigate, beforeNavigate, replaceState } from "$app/navigation";
	import { page } from "$app/state";
	import Avatar from "$lib/components/Avatar.svelte";
	import Logo from "$lib/components/Logo.svelte";
	import Toaster from "$lib/components/Toaster.svelte";
	import AuthDialog from "$lib/components/AuthDialog.svelte";
	import { authDialog, openAuth } from "$lib/authDialog.svelte";
	import { tooltip } from "$lib/tooltip";
	import { REDIRECT_TOASTS, toast } from "$lib/toast.svelte";
	import type { Snippet } from "svelte";
	import type { LayoutData } from "./$types";

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	/** Marks the menu item for the section you're in. */
	const current = (match: (path: string) => boolean) =>
		match(page.url.pathname) ? ("page" as const) : undefined;

	/**
	 * Show a toast when a server redirect adds ?toast=<key>, then remove it from the address bar.
	 * afterNavigate runs exactly once per navigation (including the first page load, after the
	 * router is ready), so removing the parameter can't trigger it again.
	 */
	/**
	 * Something needed an account (a save redirected to the log in page, or a "log in to …"
	 * link): log in with a popup instead, so the person stays where they are. The header links
	 * and the log in pages themselves still go to the pages.
	 */
	const AUTH_PAGES = [
		"/login",
		"/signup",
		"/forgot-password",
		"/reset-password"
	];
	beforeNavigate(({ to, from, type, cancel }) => {
		const url = to?.url;
		if (!url || (type !== "goto" && type !== "link")) return;
		if (url.pathname !== "/login" && url.pathname !== "/signup") return;
		if (!url.searchParams.has("redirectTo")) return;
		if (!from || AUTH_PAGES.includes(from.url.pathname)) return;
		cancel();
		openAuth(
			url.pathname === "/signup" ? "signup" : "login",
			url.searchParams.get("redirectTo"),
			url.searchParams.get("reason")
		);
	});
	afterNavigate(() => (authDialog.open = false));

	afterNavigate(({ to }) => {
		const key = to?.url.searchParams.get("toast");
		if (!to || !key) return;
		const t = REDIRECT_TOASTS[key];
		if (t) toast(t.message, t.kind, t.durationMs, t.title);
		const clean = new URL(to.url);
		clean.searchParams.delete("toast");
		// The router finishes setting up right after this callback; wait one tick before touching history
		setTimeout(() => {
			try {
				replaceState(clean, {});
			} catch {
				// Not critical: the parameter just stays in the address bar
			}
		});
	});
</script>

<svelte:head>
	<!-- The one "real" address of every page: without ?toast=…, search terms etc., so search
	     engines don't count variants of the same page as different pages -->
	<link rel="canonical" href="{page.url.origin}{page.url.pathname}" />
</svelte:head>

<header class="site-header">
	<div class="container header-inner">
		<a class="logo" href="/" aria-label="Hear Me Out home">
			<Logo size={30} />
			<span class="logo-text">Hear Me Out</span>
		</a>

		<nav class="main-nav" aria-label="Main">
			<a
				href="/templates"
				aria-current={current((p) => p.startsWith("/templates"))}>Templates</a
			>
			{#if data.user}
				<a href="/lists" aria-current={current((p) => p === "/lists")}
					>Tier Lists</a
				>
				{#if data.isAdmin}
					<a href="/admin" aria-current={current((p) => p.startsWith("/admin"))}
						>Admin</a
					>
				{/if}
				<a
					href="/me"
					class="avatar"
					aria-current={current((p) => p === "/me")}
					aria-label="{data.username ?? 'My page'}: my page"
					use:tooltip={data.username ?? "My page"}
				>
					<Avatar name={data.username} path={data.avatarPath} size={36} />
				</a>
			{:else}
				<a href="/login">Log in</a>
				<a class="btn btn-small" href="/signup">Sign up</a>
			{/if}
		</nav>
	</div>
</header>

<main class="container page">
	{@render children()}
</main>

<Toaster />
<AuthDialog />

<footer class="site-footer container">
	<p>Every great ranking starts with “hear me out…”</p>
	<p>
		<a href="/privacy">Privacy</a>
		{#if env.PUBLIC_SOURCE_URL}
			· <a href={env.PUBLIC_SOURCE_URL} rel="noopener">Source code</a> · Free
			software under the
			<a href="https://www.gnu.org/licenses/agpl-3.0.html" rel="noopener">
				AGPL-3.0
			</a>
		{/if}
	</p>
</footer>
