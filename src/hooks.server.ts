import { createServerClient } from "@supabase/ssr";
import { redirect, type Handle } from "@sveltejs/kit";
import { sequence } from "@sveltejs/kit/hooks";
import {
	PUBLIC_SUPABASE_ANON_KEY,
	PUBLIC_SUPABASE_URL
} from "$env/static/public";
import { needsUsername } from "$lib/server/auth";

/** Creates a Supabase client per request that reads and writes the auth cookies. */
const supabase: Handle = async ({ event, resolve }) => {
	event.locals.supabase = createServerClient(
		PUBLIC_SUPABASE_URL,
		PUBLIC_SUPABASE_ANON_KEY,
		{
			// Logins happen on the server, so Supabase would record "node" as every session's
			// device; passing the visitor's browser on lets the admin page show "Chrome on Android"
			global: {
				headers: {
					"user-agent": event.request.headers.get("user-agent") ?? "unknown"
				}
			},
			cookies: {
				getAll: () => event.cookies.getAll(),
				setAll: (cookiesToSet) => {
					cookiesToSet.forEach(({ name, value, options }) => {
						event.cookies.set(name, value, { ...options, path: "/" });
					});
				}
			}
		}
	);

	/**
	 * The session from getSession() comes straight from the cookie and isn't verified, so we only
	 * use it to skip the network call for visitors who aren't logged in. The user itself always
	 * comes from getUser(), which checks the token with the Supabase Auth server.
	 */
	event.locals.getVerifiedUser = async () => {
		const {
			data: { session }
		} = await event.locals.supabase.auth.getSession();
		if (!session) return null;

		const {
			data: { user },
			error
		} = await event.locals.supabase.auth.getUser();
		return error ? null : user;
	};

	return resolve(event, {
		filterSerializedResponseHeaders: (name) =>
			name === "content-range" || name === "x-supabase-api-version"
	});
};

/**
 * If Supabase can't use our /auth/confirm address (e.g. it isn't in the redirect allow list),
 * it falls back to the Site URL and the confirmation code lands on the front page.
 * Forward it to /auth/confirm so the user still gets logged in.
 */
const authCallback: Handle = async ({ event, resolve }) => {
	const { url } = event;
	if (
		url.pathname !== "/auth/confirm" &&
		(url.searchParams.has("code") || url.searchParams.has("token_hash"))
	) {
		redirect(303, `/auth/confirm${url.search}`);
	}
	return resolve(event);
};

/** Pages that require a signed-in user. */
const PROTECTED = ["/templates/new", "/me", "/welcome"];
const PROTECTED_PATTERNS = [
	/^\/lists\/?$/, // your own lists (single lists stay shareable)
	/^\/templates\/[^/]+\/edit$/, // (ranking works without an account; saving asks to log in)
	/^\/lists\/[^/]+\/edit$/
];

const authGuard: Handle = async ({ event, resolve }) => {
	const user = await event.locals.getVerifiedUser();
	event.locals.user = user;

	const path = event.url.pathname;
	const needsAuth =
		PROTECTED.some((p) => path.startsWith(p)) ||
		PROTECTED_PATTERNS.some((r) => r.test(path));

	if (needsAuth && !user) {
		redirect(
			303,
			`/login?redirectTo=${encodeURIComponent(path + event.url.search)}`
		);
	}

	// New Google/Discord accounts pick a username before they can make or edit anything
	// (only checked on these pages, so browsing costs no extra database call)
	if (
		needsAuth &&
		user &&
		path !== "/welcome" &&
		(await needsUsername(event.locals.supabase, user.id))
	) {
		redirect(
			303,
			`/welcome?next=${encodeURIComponent(path + event.url.search)}`
		);
	}

	return resolve(event);
};

/**
 * Standard protective headers, and no paths starting with "//": older SvelteKit 2 versions can
 * treat those as another site's address after an enhanced form submit (GHSA-pfhg-q3qv-9q6r,
 * only fixed in SvelteKit 3).
 */
const security: Handle = async ({ event, resolve }) => {
	if (event.url.pathname.startsWith("//"))
		redirect(308, event.url.pathname.replace(/^\/+/, "/") + event.url.search);
	const response = await resolve(event);
	response.headers.set("X-Frame-Options", "DENY");
	response.headers.set("X-Content-Type-Options", "nosniff");
	response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
	response.headers.set(
		"Permissions-Policy",
		"camera=(), microphone=(), geolocation=(), payment=()"
	);
	return response;
};

export const handle = sequence(security, authCallback, supabase, authGuard);
