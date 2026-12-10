/** The users list's search and filter, kept while moving between users. */
export const adminFilters = $state({
	query: "",
	show: "all" as "all" | "week" | "suspended" | "flagged" | "duplicates"
});
