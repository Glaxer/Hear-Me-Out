import { PUBLIC_SUPABASE_URL } from "$env/static/public";

export const IMAGE_BUCKET = "item-images";
export const AVATAR_BUCKET = "avatars";

/** Public URL for an image stored in the item-images bucket. */
export function imageUrl(path: string | null): string | null {
	if (!path) return null;
	// Pictures that only exist in this browser so far (quick tier lists that aren't saved yet)
	if (path.startsWith("blob:")) return path;
	return `${PUBLIC_SUPABASE_URL}/storage/v1/object/public/${IMAGE_BUCKET}/${path}`;
}

export function avatarUrl(path: string | null | undefined): string | null {
	if (!path) return null;
	return `${PUBLIC_SUPABASE_URL}/storage/v1/object/public/${AVATAR_BUCKET}/${path}`;
}
