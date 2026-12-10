import { error } from "@sveltejs/kit";
import { isOffensiveUsername } from "$lib/server/usernameFilter";
import { duplicateCount, type AdminUserRow } from "$lib/admin";
import type { AdminReport } from "$lib/reports";
import type { LayoutServerLoad } from "./$types";

// Not admins (and logged-out visitors) see the same 404 as for any page that doesn't exist
export const load: LayoutServerLoad = async ({ locals, parent }) => {
	const { isAdmin } = await parent();
	if (!locals.user || !isAdmin) error(404, "Not found");

	const [users, reports, templates] = await Promise.all([
		locals.supabase.rpc("admin_users"),
		locals.supabase.rpc("admin_reports"),
		locals.supabase
			.from("templates")
			.select("owner_id, title")
			.eq("is_quick", false)
	]);
	const titlesByOwner = new Map<string, string[]>();
	for (const t of templates.data ?? [])
		titlesByOwner.set(t.owner_id, [
			...(titlesByOwner.get(t.owner_id) ?? []),
			t.title
		]);
	if (users.error) error(500, "Could not load the users.");
	return {
		users: ((users.data ?? []) as AdminUserRow[]).map((u) => ({
			...u,
			flagged: isOffensiveUsername(u.username),
			duplicates: duplicateCount(titlesByOwner.get(u.id) ?? [])
		})),
		reports: (reports.data ?? []) as AdminReport[]
	};
};
