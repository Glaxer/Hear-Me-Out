const dateFormat = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	year: "numeric"
});

/** "today", "yesterday", "3 days ago", "2 weeks ago", or the date for anything older. */
export function timeAgo(iso: string, now = new Date()): string {
	const then = new Date(iso);
	const startOf = (d: Date) =>
		new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
	const days = Math.round((startOf(now) - startOf(then)) / 86_400_000);
	if (days <= 0) return "today";
	if (days === 1) return "yesterday";
	if (days < 7) return `${days} days ago`;
	if (days < 28) {
		const weeks = Math.floor(days / 7);
		return `${weeks} ${weeks === 1 ? "week" : "weeks"} ago`;
	}
	return `on ${dateFormat.format(then)}`;
}
