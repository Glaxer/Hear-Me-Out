import { json } from "@sveltejs/kit";
import { enabledOAuthProviders } from "$lib/server/auth";
import type { RequestHandler } from "./$types";

/** The OAuth providers switched on in Supabase, for the log in popup. */
export const GET: RequestHandler = async ({ fetch }) =>
	json(await enabledOAuthProviders(fetch), {
		headers: { "cache-control": "public, max-age=300" }
	});
