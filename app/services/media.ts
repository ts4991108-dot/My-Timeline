import * as FileSystem from 'expo-file-system';
import { decode as base64Decode } from 'base64-arraybuffer';
import { MEDIA_BUCKET, supabase } from './supabase';
import type { Media, MediaType } from '../types/database';

const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1 hour

function extensionFor(uri: string, mediaType: MediaType) {
  const match = uri.match(/\.([a-zA-Z0-9]+)$/);
  if (match) return match[1].toLowerCase();
  return mediaType === 'video' ? 'mp4' : 'jpg';
}

function contentTypeFor(extension: string, mediaType: MediaType) {
  if (mediaType === 'video') return `video/${extension === 'mov' ? 'quicktime' : extension}`;
  return `image/${extension === 'jpg' ? 'jpeg' : extension}`;
}

/**
 * Uploads a local file (from the camera/gallery picker) into the private
 * media bucket under `<timelineId>/<entryId>/...` and records a `media` row.
 * Storage access at that path is gated by the same RLS rules as `entries`
 * (see supabase/migrations/0001_init.sql), so the path prefix matters.
 */
export async function uploadMedia(input: {
  timelineId: string;
  entryId: string;
  localUri: string;
  mediaType: MediaType;
  durationSeconds?: number;
}): Promise<Media> {
  const extension = extensionFor(input.localUri, input.mediaType);
  const contentType = contentTypeFor(extension, input.mediaType);
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const storagePath = `${input.timelineId}/${input.entryId}/${filename}`;

  const base64 = await FileSystem.readAsStringAsync(input.localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const { error: uploadError } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(storagePath, base64Decode(base64), { contentType, upsert: false });
  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from('media')
    .insert({
      entry_id: input.entryId,
      storage_path: storagePath,
      media_type: input.mediaType,
      duration_seconds: input.durationSeconds ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteMedia(media: Media): Promise<void> {
  const { error: dbError } = await supabase.from('media').delete().eq('id', media.id);
  if (dbError) throw dbError;

  await supabase.storage.from(MEDIA_BUCKET).remove([media.storage_path]);
}

/** Media is private; always resolve a short-lived signed URL to display it. */
export async function getSignedMediaUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);
  if (error) throw error;
  return data.signedUrl;
}
