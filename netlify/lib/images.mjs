import { randomUUID } from 'node:crypto';
import { InvalidRequest, serviceFetch, supabaseUrl } from './shared.mjs';

const BUCKET = 'site-images';
const MAX_BYTES = 2 * 1024 * 1024;
// Base64 adds a third; the rest covers the JSON wrapper.
export const MAX_IMAGE_REQUEST = Math.ceil(MAX_BYTES / 3) * 4 + 200;

export function withImageUrl(row) {
  return { ...row, image_url: row.image_path ? `${supabaseUrl()}/storage/v1/object/public/${BUCKET}/${row.image_path}` : '' };
}

/** Stores a JPEG (the dashboard converts every picture to JPEG) and returns its generated name. */
export async function saveImage(input) {
  if (typeof input?.data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(input.data)) throw new InvalidRequest('The picture could not be read.');
  const bytes = Buffer.from(input.data, 'base64');
  if (bytes.length > MAX_BYTES) throw new InvalidRequest('The picture must be smaller than 2 MB.');
  if (bytes.length < 4 || bytes.readUIntBE(0, 3) !== 0xffd8ff) throw new InvalidRequest('The picture must be a JPEG image.');
  const name = `${randomUUID()}.jpg`;
  const response = await serviceFetch(`/storage/v1/object/${BUCKET}/${name}`, {
    method: 'POST', headers: { 'content-type': 'image/jpeg', 'cache-control': 'max-age=31536000' }, body: bytes,
  });
  if (!response.ok) throw new Error(`Image upload failed (${response.status}).`);
  return name;
}

/** Best effort: the record is already saved, so a leftover file must not fail the request. */
export async function removeImage(name) {
  if (!name) return;
  try {
    const response = await serviceFetch(`/storage/v1/object/${BUCKET}/${name}`, { method: 'DELETE' });
    if (!response.ok) console.warn(`Image cleanup failed (${response.status}).`);
  } catch (error) {
    console.warn('Image cleanup failed:', error.message);
  }
}
