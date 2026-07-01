import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { signOut } from '../../services/auth';
import { getMyProfile } from '../../services/users';
import type { User } from '../../types/database';

export default function SettingsScreen() {
  const [profile, setProfile] = useState<User | null>(null);

  useEffect(() => {
    getMyProfile()
      .then(setProfile)
      .catch(() => setProfile(null));
  }, []);

  function handleSignOut() {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
    ]);
  }

  function handleDeleteAccount() {
    Alert.alert(
      'Delete account',
      'This permanently deletes your account and everything on your timeline, including photos and videos shared with you have added. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            // MVP placeholder: account deletion must run server-side (Edge
            // Function with the service role) so it can also purge Storage
            // objects. Wire this up before shipping.
            Alert.alert('Not yet available', 'Account deletion will be available in a future update. Contact support to delete your data now.');
          },
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={26} color="#1a1a2e" />
        </View>
        <View>
          <Text style={styles.name}>{profile?.display_name ?? '—'}</Text>
          <Text style={styles.email}>{profile?.email ?? ''}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Privacy</Text>
        <Text style={styles.rowText}>Your timeline is private by default. Only people you invite from the Sharing screen can view or contribute.</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Account</Text>
        <Pressable style={styles.row} onPress={handleSignOut}>
          <Text style={styles.rowLabel}>Sign Out</Text>
          <Ionicons name="log-out-outline" size={20} color="#888" />
        </Pressable>
        <Pressable style={styles.row} onPress={handleDeleteAccount}>
          <Text style={[styles.rowLabel, styles.destructive]}>Delete Account & Data</Text>
          <Ionicons name="trash-outline" size={20} color="#c0392b" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingHorizontal: 20 },
  title: { fontSize: 26, fontWeight: '700', paddingTop: 12, paddingBottom: 16 },
  profileCard: { flexDirection: 'row', alignItems: 'center', marginBottom: 28 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#f0f0f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  name: { fontSize: 17, fontWeight: '600' },
  email: { fontSize: 14, color: '#888', marginTop: 2 },
  section: { marginBottom: 24 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#888', textTransform: 'uppercase', marginBottom: 8 },
  rowText: { fontSize: 14, color: '#555', lineHeight: 20 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  rowLabel: { fontSize: 16 },
  destructive: { color: '#c0392b' },
});
