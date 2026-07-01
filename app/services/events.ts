import { supabase } from './supabase';
import type { TimelineEvent } from '../types/database';

export async function listEvents(timelineId: string): Promise<TimelineEvent[]> {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('timeline_id', timelineId)
    .order('start_date', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getEvent(eventId: string): Promise<TimelineEvent> {
  const { data, error } = await supabase.from('events').select('*').eq('id', eventId).single();
  if (error) throw error;
  return data;
}

export async function createEvent(input: {
  timelineId: string;
  title: string;
  startDate: string;
  endDate: string;
}): Promise<TimelineEvent> {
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
    .from('events')
    .insert({
      timeline_id: input.timelineId,
      title: input.title,
      start_date: input.startDate,
      end_date: input.endDate,
      created_by: profile.id,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}
