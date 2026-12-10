import { error } from "@sveltejs/kit";
import type { AdminUserRow } from "$lib/admin";
import type { LayoutServerLoad } from "./$types";

// Not admins (and logged-out visitors) see the same 404 as for any page that doesn't exist
export const load: LayoutServerLoad = async ({ locals, parent }) => {
	const { isAdmin } = await parent();
	if (!locals.user || !isAdmin) error(404, "Not found");

	const { data, error: listError } = await locals.supabase.rpc("admin_users");
	if (listError) error(500, "Could not load the users.");
	return { users: (data ?? []) as AdminUserRow[] };
};
