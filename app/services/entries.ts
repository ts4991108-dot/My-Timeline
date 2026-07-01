import { supabase } from './supabase';
import type { Entry, EntryWithMedia } from '../types/database';

export async function listEntries(timelineId: string): Promise<EntryWithMedia[]> {
  const { data, error } = await supabase
    .from('entries')
    .select('*, media(*)')
    .eq('timeline_id', timelineId)
    .order('entry_date', { ascending: false });
  if (error) throw error;
  return (data ?? []) as EntryWithMedia[];
}

export async function listEntriesForEvent(eventId: string): Promise<EntryWithMedia[]> {
  const { data, error } = await supabase
    .from('entries')
    .select('*, media(*)')
    .eq('event_id', eventId)
    .order('entry_date', { ascending: true });
  if (error) throw error;
  return (data ?? []) as EntryWithMedia[];
}

export async function getEntry(entryId: string): Promise<EntryWithMedia> {
  const { data, error } = await supabase.from('entries').select('*, media(*)').eq('id', entryId).single();
  if (error) throw error;
  return data as EntryWithMedia;
}

export async function createEntry(input: {
  timelineId: string;
  entryDate: string;
  caption?: string;
  eventId?: string;
}): Promise<Entry> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select('id')
    .eq('auth_id', user.id)
    .single();
  if (profileError) throw profileError;

  const { data, error } = await supabase
    .from('entries')
    .insert({
      timeline_id: input.timelineId,
      entry_date: input.entryDate,
      caption: input.caption ?? null,
      event_id: input.eventId ?? null,
      created_by: profile.id,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateEntry(
  entryId: string,
  updates: Partial<Pick<Entry, 'caption' | 'entry_date' | 'event_id'>>
): Promise<Entry> {
  const { data, error } = await supabase.from('entries').update(updates).eq('id', entryId).select().single();
  if (error) throw error;
  return data;
}

export async function deleteEntry(entryId: string): Promise<void> {
  const { error } = await supabase.from('entries').delete().eq('id', entryId);
  if (error) throw error;
}
