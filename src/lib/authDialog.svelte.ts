/**
 * The log in / sign up popup, shown when something needs an account (saving a ranking, a quick
 * tier list, a favorite) instead of sending the person away to the log in page.
 */
export type AuthMode = "login" | "signup";

export const authDialog = $state<{
	open: boolean;
	mode: AuthMode;
	redirectTo: string | null;
	reason: string | null;
}>({ open: false, mode: "login", redirectTo: null, reason: null });

/** What's kept while logging in, shown as a row of pictures in the popup. */
export const authPreview = $state<{
	noun: string | null;
	items: { label: string; src: string | null }[];
}>({ noun: null, items: [] });

export function openAuth(
	mode: AuthMode,
	redirectTo: string | null,
	reason: string | null = null
) {
	Object.assign(authDialog, { open: true, mode, redirectTo, reason });
}

export function setAuthPreview(
	noun: string | null,
	items: { label: string; src: string | null }[]
) {
	authPreview.noun = noun;
	authPreview.items = items.slice(0, 5);
}
