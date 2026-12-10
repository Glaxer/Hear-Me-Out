import { error } from "@sveltejs/kit";
import { isOffensiveUsername } from "$lib/server/usernameFilter";
import type { AdminUserRow } from "$lib/admin";
import type { AdminReport } from "$lib/reports";
import type { LayoutServerLoad } from "./$types";

// Not admins (and logged-out visitors) see the same 404 as for any page that doesn't exist
export const load: LayoutServerLoad = async ({ locals, parent }) => {
	const { isAdmin } = await parent();
	if (!locals.user || !isAdmin) error(404, "Not found");

	const [users, reports] = await Promise.all([
		locals.supabase.rpc("admin_users"),
		locals.supabase.rpc("admin_reports")
	]);
	if (users.error) error(500, "Could not load the users.");
	return {
		users: ((users.data ?? []) as AdminUserRow[]).map((u) => ({
			...u,
			flagged: isOffensiveUsername(u.username)
		})),
		reports: (reports.data ?? []) as AdminReport[]
	};
};
