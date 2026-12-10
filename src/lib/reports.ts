export type ReportKind = "template" | "list";

export const REPORT_REASONS = [
	{ value: "sexual", label: "Sexual content or nudity" },
	{ value: "hate", label: "Hate or harassment" },
	{ value: "violence", label: "Violence or gore" },
	{ value: "spam", label: "Spam or scam" },
	{ value: "username", label: "Offensive username" },
	{ value: "other", label: "Something else" }
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export function reasonLabel(value: string): string {
	return REPORT_REASONS.find((r) => r.value === value)?.label ?? value;
}

export interface AdminReport {
	kind: ReportKind;
	id: string;
	title: string | null;
	format: string | null;
	visibility: string | null;
	hidden_at: string | null;
	deleted: boolean;
	open: number;
	last_at: string;
	handled_at: string | null;
	owner_id: string | null;
	owner: string | null;
	pictures: string[];
	reports: {
		reason: string;
		note: string;
		created_at: string;
		reporter: string | null;
		handled_at: string | null;
		outcome: "restored" | "kept_hidden" | null;
	}[];
}

/** "Hidden", "Needs a look" or "Handled": what the admin still has to do. */
export function reportStatus(r: AdminReport): "open" | "hidden" | "handled" {
	if (r.open > 0) return r.hidden_at ? "hidden" : "open";
	return "handled";
}
