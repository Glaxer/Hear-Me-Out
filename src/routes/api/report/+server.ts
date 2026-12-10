import { json } from "@sveltejs/kit";
import { REPORT_REASONS } from "$lib/reports";
import { isUuid } from "$lib/server/data";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user)
		return json({ error: "Log in to report it." }, { status: 401 });
	const body = await request.json().catch(() => null);
	const kind = body?.kind;
	const id = String(body?.id ?? "");
	const reason = body?.reason;
	if (
		(kind !== "template" && kind !== "list") ||
		!isUuid(id) ||
		!REPORT_REASONS.some((r) => r.value === reason)
	)
		return json({ error: "Pick a reason." }, { status: 400 });

	const { error } = await locals.supabase.rpc("report_content", {
		kind,
		target: id,
		reason,
		note: String(body?.note ?? "").slice(0, 300)
	});
	if (error)
		return json(
			{
				error: error.message.includes("own")
					? "You can’t report your own."
					: error.message.includes("Too many")
						? "You’ve sent a lot of reports today. Try again tomorrow."
						: "Could not send the report. Please try again."
			},
			{ status: 400 }
		);
	return json({ ok: true });
};
