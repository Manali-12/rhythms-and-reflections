/**
 * Shared photo compression: downscale + re-encode to a JPEG data-URL before
 * anything is persisted (photo-of-the-day, vision-board collages, library
 * photos). Keeps stored images at ~100–300 KB instead of multi-MB originals,
 * and data-URLs ride the JSON/Drive backup without extra upload plumbing.
 */
export async function compressPhoto(file: File, max = 1600, quality = 0.82): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', quality);
}
