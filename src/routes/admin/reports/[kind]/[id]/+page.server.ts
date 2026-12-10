import { error, fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, parent }) => {
	const { reports } = await parent();
	const report = reports.find(
		(r) => r.kind === params.kind && r.id === params.id
	);
	if (!report) error(404, "Report not found");
	return { report };
};

export const actions: Actions = {
	resolve: async ({ locals, params, request }) => {
		const form = await request.formData();
		const keep = form.get("keep") === "1";
		const { error: e } = await locals.supabase.rpc("admin_resolve_reports", {
			kind: params.kind,
			target: params.id,
			keep_hidden: keep
		});
		if (e)
			return fail(500, { error: "Could not save that. Please try again." });
		return {
			message: keep
				? "Hidden. Only its owner can see it."
				: "It’s back up for everyone."
		};
	}
};
