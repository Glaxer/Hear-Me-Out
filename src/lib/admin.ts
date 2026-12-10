import type { TemplateFormat } from "./types";

export interface AdminUserRow {
	id: string;
	username: string;
	avatar_path: string | null;
	email: string | null;
	joined_at: string;
	last_sign_in_at: string | null;
	last_active_at: string | null;
	sessions: number;
	templates: number;
	rankings: number;
	banned_until: string | null;
	is_admin: boolean;
	/** The username filter would refuse this name today. */
	flagged?: boolean;
	/** Extra templates with the same title as another of theirs. */
	duplicates?: number;
}

export interface AdminUserDetail {
	id: string;
	username: string;
	avatar_path: string | null;
	email: string | null;
	email_confirmed: boolean;
	has_password: boolean;
	joined_at: string;
	last_sign_in_at: string | null;
	banned_until: string | null;
	is_admin: boolean;
	flagged?: boolean;
	identities: {
		provider: string;
		email: string | null;
		created_at: string;
		last_sign_in_at: string | null;
	}[];
	sessions: {
		id: string;
		user_agent: string | null;
		created_at: string;
		active_at: string | null;
	}[];
	suspension: {
		reason: string;
		until: string;
		created_at: string;
		by: string | null;
	} | null;
	templates: AdminContent[];
	rankings: AdminContent[];
}

export interface AdminContent {
	id: string;
	title: string;
	format: TemplateFormat;
	visibility: string;
	created_at: string;
	/** Templates only. */
	rankings?: number;
}

const titleKey = (title: string) => title.trim().toLowerCase();

/** How many templates are extra copies of a title already used ("Pizza Toppings" twice: 1). */
export function duplicateCount(titles: string[]): number {
	return titles.length - new Set(titles.map(titleKey)).size;
}

export function isDuplicateTitle(title: string, titles: string[]): boolean {
	return titles.filter((t) => titleKey(t) === titleKey(title)).length > 1;
}

export const SUSPEND_LENGTHS = [
	{ value: "1", label: "1 day" },
	{ value: "7", label: "7 days" },
	{ value: "30", label: "30 days" },
	{ value: "forever", label: "Until I lift it" }
] as const;

const TIME = new Intl.DateTimeFormat("en-GB", {
	hour: "2-digit",
	minute: "2-digit"
});
const DAY = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short"
});
const DAY_YEAR = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	year: "numeric"
});

function startOfDay(d: Date) {
	return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** "Today 14:24", "Yesterday", "8 Dec", or "8 Dec 2025" for another year. */
export function when(iso: string | null, now = new Date()): string {
	if (!iso) return "Never";
	const d = new Date(iso);
	const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
	if (days === 0) return `Today ${TIME.format(d)}`;
	if (days === 1) return "Yesterday";
	return d.getFullYear() === now.getFullYear()
		? DAY.format(d)
		: DAY_YEAR.format(d);
}

export function activeToday(iso: string | null, now = new Date()): boolean {
	return !!iso && startOfDay(new Date(iso)) === startOfDay(now);
}

/** Suspensions "until I lift it" are 100 years long. */
export function suspendedUntil(iso: string): string {
	const d = new Date(iso);
	return d.getFullYear() - new Date().getFullYear() > 50
		? "Suspended until lifted"
		: `Suspended until ${DAY.format(d)}`;
}

/** A rough "Chrome on Android" from a browser's user agent. */
export function device(userAgent: string | null): string {
	// Sessions from before the site passed the browser on were all recorded as "node"
	if (!userAgent || userAgent === "node" || userAgent === "unknown")
		return "Unknown device";
	const ua = userAgent;
	const browser = /Edg\//.test(ua)
		? "Edge"
		: /OPR\//.test(ua)
			? "Opera"
			: /Firefox\//.test(ua)
				? "Firefox"
				: /Chrome\//.test(ua) || /CriOS/.test(ua)
					? "Chrome"
					: /Safari\//.test(ua)
						? "Safari"
						: "A browser";
	const os = /iPhone/.test(ua)
		? "iPhone"
		: /iPad/.test(ua)
			? "iPad"
			: /Android/.test(ua)
				? "Android"
				: /Windows/.test(ua)
					? "Windows"
					: /Mac OS X/.test(ua)
						? "Mac"
						: /Linux/.test(ua)
							? "Linux"
							: null;
	return os ? `${browser} on ${os}` : browser;
}
