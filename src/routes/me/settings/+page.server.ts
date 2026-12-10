import { fail, redirect } from "@sveltejs/kit";
import { AVATAR_BUCKET, IMAGE_BUCKET } from "$lib/images";
import {
	enabledOAuthProviders,
	hasPassword,
	isOAuthProvider,
	OAUTH_PROVIDERS
} from "$lib/server/auth";
import { isPwnedPassword, PWNED_MESSAGE } from "$lib/server/pwned";
import {
	MIN_PASSWORD_LENGTH,
	USERNAME_HINT,
	USERNAME_PATTERN
} from "$lib/validation";
import {
	OFFENSIVE_USERNAME,
	isOffensiveUsername
} from "$lib/server/usernameFilter";
import { checkImage } from "$lib/server/imageCheck";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, fetch }) => {
	if (!locals.user) redirect(303, "/login?redirectTo=/me/settings");

	const [{ data: identityData }, enabled] = await Promise.all([
		locals.supabase.auth.getUserIdentities(),
		enabledOAuthProviders(fetch)
	]);
	const identities = identityData?.identities ?? [];

	// Google/Discord: shown if switched on in Supabase, or if already connected
	const logins = OAUTH_PROVIDERS.map((provider) => {
		const identity = identities.find((i) => i.provider === provider);
		const email = identity?.identity_data?.email;
		return {
			provider,
			connected: !!identity,
			email: typeof email === "string" ? email : null
		};
	}).filter((l) => l.connected || enabled.includes(l.provider));

	return {
		email: locals.user.email ?? null,
		hasPassword: hasPassword(locals.user),
		logins,
		// Disconnecting is only allowed while another way to log in is left
		loginCount: identities.length
	};
};

/** Removes every file in the user's folder of a bucket (best effort, in pages of 1000). */
async function deleteAllImages(
	supabase: SupabaseClient,
	userId: string,
	bucketName: string
) {
	const bucket = supabase.storage.from(bucketName);
	for (let round = 0; round < 50; round++) {
		const { data, error } = await bucket.list(userId, { limit: 1000 });
		if (error || !data || data.length === 0) return;
		const { error: removeError } = await bucket.remove(
			data.map((f) => `${userId}/${f.name}`)
		);
		if (removeError) return;
	}
}

/** Saves the new picture and deletes every other file in the user's avatar folder. */
async function setAvatar(
	supabase: SupabaseClient,
	userId: string,
	path: string | null
) {
	const { error } = await supabase
		.from("profiles")
		.update({ avatar_path: path })
		.eq("id", userId);
	if (error) return error;
	// Also catches uploads whose save failed earlier
	const bucket = supabase.storage.from(AVATAR_BUCKET);
	const { data: files } = await bucket.list(userId, { limit: 100 });
	const unused = (files ?? [])
		.map((f) => `${userId}/${f.name}`)
		.filter((p) => p !== path);
	if (unused.length) await bucket.remove(unused);
	return null;
}

export const actions: Actions = {
	avatar: async ({ request, locals }) => {
		const user = locals.user;
		if (!user) redirect(303, "/login?redirectTo=/me/settings");

		const path = String((await request.formData()).get("path") ?? "");
		const ownFile = new RegExp(`^${user.id}/[0-9a-f-]{36}\\.(webp|jpg)$`).test(
			path
		);
		if (!ownFile)
			return fail(400, {
				section: "avatar",
				error: "That picture couldn’t be saved. Please try again."
			});

		const bucket = locals.supabase.storage.from(AVATAR_BUCKET);
		const verdict = await checkImage(bucket.getPublicUrl(path).data.publicUrl);
		if (verdict === "blocked") {
			await bucket.remove([path]);
			return fail(400, {
				section: "avatar",
				error: "That picture can’t be used. Pick another one."
			});
		}

		if (await setAvatar(locals.supabase, user.id, path))
			return fail(500, {
				section: "avatar",
				error: "Could not save your picture. Please try again."
			});
		return { section: "avatar", success: "Profile picture updated." };
	},

	removeAvatar: async ({ locals }) => {
		const user = locals.user;
		if (!user) redirect(303, "/login?redirectTo=/me/settings");

		if (await setAvatar(locals.supabase, user.id, null))
			return fail(500, {
				section: "avatar",
				error: "Could not remove your picture. Please try again."
			});
		return { section: "avatar", success: "Profile picture removed." };
	},

	username: async ({ request, locals }) => {
		const user = locals.user;
		if (!user) redirect(303, "/login?redirectTo=/me/settings");

		const username = String(
			(await request.formData()).get("username") ?? ""
		).trim();
		if (!USERNAME_PATTERN.test(username)) {
			return fail(400, { section: "username", username, error: USERNAME_HINT });
		}
		if (isOffensiveUsername(username)) {
			return fail(400, {
				section: "username",
				username,
				error: OFFENSIVE_USERNAME
			});
		}

		// Usernames are unique regardless of upper/lower case
		const { data: taken } = await locals.supabase
			.from("profiles")
			.select("id")
			.ilike("username", username)
			.neq("id", user.id)
			.maybeSingle();
		if (taken)
			return fail(400, {
				section: "username",
				username,
				error: "That username is already taken."
			});

		const { error } = await locals.supabase
			.from("profiles")
			.update({ username, needs_username: false })
			.eq("id", user.id);
		if (error) {
			const message =
				error.code === "23505"
					? "That username is already taken."
					: "Could not save your username. Please try again.";
			return fail(400, { section: "username", username, error: message });
		}
		return {
			section: "username",
			title: "Username updated",
			success: `You’re now ${username}.`
		};
	},

	password: async ({ request, locals }) => {
		if (!locals.user) redirect(303, "/login?redirectTo=/me/settings");

		const form = await request.formData();
		const password = String(form.get("password") ?? "");
		const confirm = String(form.get("confirm") ?? "");

		if (password.length < MIN_PASSWORD_LENGTH) {
			return fail(400, {
				section: "password",
				error: `Your new password needs at least ${MIN_PASSWORD_LENGTH} characters.`
			});
		}
		if (password !== confirm) {
			return fail(400, {
				section: "password",
				error: "The two passwords don’t match."
			});
		}
		if (await isPwnedPassword(password)) {
			return fail(400, { section: "password", error: PWNED_MESSAGE });
		}

		const { error } = await locals.supabase.auth.updateUser({ password });
		if (error) {
			const message =
				error.code === "same_password"
					? "That’s already your password. Pick a different one."
					: error.code === "weak_password"
						? "That password is too weak. Try a longer one."
						: "Could not change your password. Please try again.";
			return fail(400, { section: "password", error: message });
		}
		return {
			section: "password",
			...(hasPassword(locals.user)
				? {
						title: "Password changed",
						success: "Use your new password next time you log in."
					}
				: {
						title: "Password set",
						success: "You can now also log in with your email and password."
					})
		};
	},

	unlink: async ({ request, locals }) => {
		if (!locals.user) redirect(303, "/login?redirectTo=/me/settings");

		const provider = (await request.formData()).get("provider");
		if (!isOAuthProvider(provider))
			return fail(400, { section: "logins", error: "Unknown login option." });

		const { data } = await locals.supabase.auth.getUserIdentities();
		const identities = data?.identities ?? [];
		const identity = identities.find((i) => i.provider === provider);
		if (!identity)
			return fail(400, {
				section: "logins",
				error: "That login method isn’t connected."
			});
		if (identities.length < 2)
			return fail(400, {
				section: "logins",
				error:
					"That’s the only login method on your account, so it can’t be removed. Connect another one first."
			});

		const { error } = await locals.supabase.auth.unlinkIdentity(identity);
		if (error)
			return fail(500, {
				section: "logins",
				error: "Couldn’t disconnect it. Please try again."
			});

		// Get a fresh login token, so it no longer lists the removed login method
		await locals.supabase.auth.refreshSession();
		// Confirmed with a toast on the page
		return { section: "logins" };
	},

	delete: async ({ request, locals }) => {
		const user = locals.user;
		if (!user) redirect(303, "/login?redirectTo=/me/settings");

		const { data: profile } = await locals.supabase
			.from("profiles")
			.select("username")
			.eq("id", user.id)
			.single();
		const typed = String(
			(await request.formData()).get("confirm") ?? ""
		).trim();
		if (!profile || typed.toLowerCase() !== profile.username.toLowerCase()) {
			return fail(400, {
				section: "delete",
				error: "Type your username exactly to confirm."
			});
		}

		// Account first, so a failure here leaves everything untouched
		const { error } = await locals.supabase.rpc("delete_my_account");
		if (error) {
			const missing =
				error.code === "PGRST202" ||
				/function.*does not exist|could not find the function/i.test(
					error.message
				);
			return fail(500, {
				section: "delete",
				error: missing
					? "Account deletion isn’t set up in the database yet (the delete_my_account function is missing)."
					: "Could not delete your account. Please try again."
			});
		}

		// Then the images: the login token stays valid for a short while after the account is gone,
		// which is enough to clear the user's own storage folder (the database can't remove storage files)
		await Promise.all([
			deleteAllImages(locals.supabase, user.id, IMAGE_BUCKET),
			deleteAllImages(locals.supabase, user.id, AVATAR_BUCKET)
		]);

		// Clear the login cookies on this device
		await locals.supabase.auth.signOut({ scope: "local" });
		redirect(303, "/?toast=account-deleted");
	}
};
