import { supabase } from './supabase';
import type { Timeline } from '../types/database';

/** The timeline owned by the current user (auto-created on signup). */
export async function getMyTimeline(): Promise<Timeline> {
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
    .from('timelines')
    .select('*')
    .eq('owner_id', profile.id)
    .single();
  if (error) throw error;
  return data;
}

/** Timelines the current user has been granted (and accepted) access to. */
export async function getSharedWithMe(): Promise<(Timeline & { role: string })[]> {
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

  // Scoped to the current user's own membership rows: without this filter,
  // an owner would also pull back OTHER people's accepted rows on their own
  // timeline (visible to them under timeline_access_select).
  const { data, error } = await supabase
    .from('timeline_access')
    .select('role, status, timelines(*)')
    .eq('user_id', profile.id)
    .eq('status', 'accepted')
    .neq('role', 'owner');
  if (error) throw error;

  return (data ?? [])
    .filter((row: any) => row.timelines)
    .map((row: any) => ({ ...row.timelines, role: row.role }));
}

export async function getTimelineById(timelineId: string): Promise<Timeline> {
  const { data, error } = await supabase.from('timelines').select('*').eq('id', timelineId).single();
  if (error) throw error;
  return data;
}
