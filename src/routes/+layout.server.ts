import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals }) => {
	const { user } = locals;
	let username: string | null = null;
	let avatarPath: string | null = null;
	let isAdmin = false;

	if (user) {
		const [{ data }, admin] = await Promise.all([
			locals.supabase
				.from("profiles")
				.select("username, avatar_path")
				.eq("id", user.id)
				.single(),
			locals.supabase.rpc("is_admin")
		]);
		username = data?.username ?? null;
		avatarPath = data?.avatar_path ?? null;
		isAdmin = admin.data === true;
	}

	// Only the verified user is sent to the browser (not the raw session from the cookie)
	return { user, username, avatarPath, isAdmin };
};
