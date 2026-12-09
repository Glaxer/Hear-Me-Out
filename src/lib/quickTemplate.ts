/**
 * A quick list is titled after its maker ("Glaxer’s pizza toppings"). Turned into a template
 * for everyone, that name comes off: "Pizza toppings".
 */
export function templateTitleFrom(
	title: string,
	username: string | null | undefined
): string {
	if (!username) return title;
	for (const quote of ["’", "'"]) {
		const prefix = `${username}${quote}s `.toLowerCase();
		if (!title.toLowerCase().startsWith(prefix)) continue;
		const rest = title.slice(prefix.length).trim();
		if (rest) return rest[0].toUpperCase() + rest.slice(1);
	}
	return title;
}
