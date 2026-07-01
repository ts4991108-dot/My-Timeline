import { supabase } from './supabase';
import type { AccessRole, TimelineAccess, User } from '../types/database';

export interface AccessRow extends TimelineAccess {
  users: Pick<User, 'id' | 'display_name' | 'email' | 'avatar_url'> | null;
}

/** Everyone with (or invited to) access to a timeline. Owner-only. */
export async function listAccess(timelineId: string): Promise<AccessRow[]> {
  const { data, error } = await supabase
    .from('timeline_access')
    .select('*, users(id, display_name, email, avatar_url)')
    .eq('timeline_id', timelineId)
    .neq('role', 'owner')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as AccessRow[];
}

/** Invite by email as a viewer or contributor. Owner-only (enforced server-side). */
export async function inviteToTimeline(
  timelineId: string,
  email: string,
  role: Extract<AccessRole, 'contributor' | 'viewer'>
): Promise<TimelineAccess> {
  const { data, error } = await supabase.rpc('invite_to_timeline', {
    _timeline_id: timelineId,
    _email: email,
    _role: role,
  });
  if (error) throw error;
  return data as TimelineAccess;
}

/** Revoke a person's access immediately. Owner-only (enforced server-side). */
export async function revokeAccess(timelineId: string, accessId: string): Promise<void> {
  const { error } = await supabase.rpc('revoke_timeline_access', {
    _timeline_id: timelineId,
    _access_id: accessId,
  });
  if (error) throw error;
}

/** Pending invites addressed to the current user, across any timeline. */
export async function listMyPendingInvites(): Promise<(AccessRow & { timelines: { title: string } | null })[]> {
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
  // an owner would also pull back OTHER people's pending invites for their
  // own timeline (visible to them under timeline_access_select).
  const { data, error } = await supabase
    .from('timeline_access')
    .select('*, users(id, display_name, email, avatar_url), timelines(title)')
    .eq('status', 'pending')
    .eq('user_id', profile.id);
  if (error) throw error;
  return (data ?? []) as any;
}

export async function acceptInvite(accessId: string): Promise<void> {
  const { error } = await supabase.from('timeline_access').update({ status: 'accepted' }).eq('id', accessId);
  if (error) throw error;
}

/** The current user's own accepted role on a timeline they don't own. */
export async function getMyRoleForTimeline(timelineId: string): Promise<AccessRole | null> {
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
    .from('timeline_access')
    .select('role')
    .eq('timeline_id', timelineId)
    .eq('user_id', profile.id)
    .eq('status', 'accepted')
    .maybeSingle();
  if (error) throw error;
  return data?.role ?? null;
}
