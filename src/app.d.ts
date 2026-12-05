import type { SupabaseClient, User } from "@supabase/supabase-js";

declare global {
	namespace App {
		interface Locals {
			supabase: SupabaseClient;
			/** The signed-in user, verified with the Supabase Auth server (null if not signed in). */
			getVerifiedUser: () => Promise<User | null>;
			user: User | null;
		}
		interface PageData {
			user: User | null;
		}
		interface PageState {
			/** Phones: everyone's bracket is open as its own screen. */
			everyoneBracket?: boolean;
			/** Phones: your bracket is open as its own screen while filling it out. */
			bracketScreen?: boolean;
		}
	}
}

export {};
