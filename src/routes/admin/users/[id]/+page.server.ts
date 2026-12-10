import { error, fail } from "@sveltejs/kit";
import { isUuid } from "$lib/server/data";
import { USERNAME_HINT, USERNAME_PATTERN } from "$lib/validation";
import { isOffensiveUsername } from "$lib/server/usernameFilter";
import type { AdminUserDetail } from "$lib/admin";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent }) => {
	await parent();
	if (!isUuid(params.id)) error(404, "Not found");
	const { data, error: loadError } = await locals.supabase.rpc("admin_user", {
		target: params.id
	});
	if (loadError) error(500, "Could not load this user.");
	if (!data) error(404, "User not found");
	const target = data as AdminUserDetail;
	return {
		target: { ...target, flagged: isOffensiveUsername(target.username) },
		me: locals.user!.id
	};
};

/** Every action is checked again in the database: these functions refuse anyone but admins. */
export const actions: Actions = {
	suspend: async ({ locals, params, request }) => {
		const form = await request.formData();
		const length = String(form.get("length") ?? "");
		const days =
			length === "forever"
				? null
				: ["1", "7", "30"].includes(length)
					? Number(length)
					: undefined;
		if (days === undefined) return fail(400, { error: "Pick how long." });
		const reason = String(form.get("reason") ?? "")
			.trim()
			.slice(0, 300);
		const { error: e } = await locals.supabase.rpc("admin_suspend", {
			target: params.id,
			days,
			reason
		});
		if (e)
			return fail(400, {
				error: e.message.includes("yourself")
					? "You can’t suspend yourself."
					: "Could not suspend them. Please try again."
			});
		return { message: "Suspended and logged out everywhere." };
	},
	lift: async ({ locals, params }) => {
		const { error: e } = await locals.supabase.rpc("admin_lift_suspension", {
			target: params.id
		});
		if (e) return fail(500, { error: "Could not lift the suspension." });
		return { message: "Suspension lifted. They can log in again." };
	},
	logout: async ({ locals, params }) => {
		const { error: e } = await locals.supabase.rpc("admin_logout_everywhere", {
			target: params.id
		});
		if (e) return fail(500, { error: "Could not log them out." });
		return { message: "Logged out on every device." };
	},
	deleteTemplate: async ({ locals, request }) => {
		const id = String((await request.formData()).get("id") ?? "");
		if (!isUuid(id)) return fail(400, { error: "Pick a template." });
		const { error: e } = await locals.supabase.rpc("admin_delete_template", {
			target: id
		});
		if (e) return fail(500, { error: "Could not delete the template." });
		return { message: "Template deleted." };
	},
	rename: async ({ locals, params, request }) => {
		const form = await request.formData();
		const username = String(form.get("username") ?? "").trim();
		if (!USERNAME_PATTERN.test(username))
			return fail(400, { error: USERNAME_HINT });
		const { error: e } = await locals.supabase.rpc("admin_rename", {
			target: params.id,
			new_username: username
		});
		if (e)
			return fail(400, {
				error:
					e.code === "23505"
						? "That username is taken."
						: "Could not rename them. Please try again."
			});
		return { message: `Renamed to ${username}.` };
	}
};
