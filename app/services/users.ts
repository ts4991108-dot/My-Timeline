import { supabase } from './supabase';
import type { User } from '../types/database';

export async function getMyProfile(): Promise<User> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');

  const { data, error } = await supabase.from('users').select('*').eq('auth_id', user.id).single();
  if (error) throw error;
  return data;
}

export async function updateMyProfile(updates: Partial<Pick<User, 'display_name' | 'avatar_url'>>): Promise<User> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');

  const { data, error } = await supabase.from('users').update(updates).eq('auth_id', user.id).select().single();
  if (error) throw error;
  return data;
}
