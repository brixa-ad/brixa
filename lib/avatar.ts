export const AVATAR_BUCKET = "avatars";
const AVATAR_SIZE = 512;

/** Public URL of a profile photo (the avatars bucket is public). */
export function avatarUrl(path: string | null | undefined) {
  return path
    ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${AVATAR_BUCKET}/${path}`
    : null;
}

/** Crop to a 512×512 JPEG in the browser; `top`: which part of a tall photo stays (0 — its top, 0.5 — the middle). */
export async function squareAvatar(file: File, top = 0.5): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  canvas
    .getContext("2d")!
    .drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) * top,
      side,
      side,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE
    );
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!blob) throw new Error("Could not encode avatar");
  return blob;
}
