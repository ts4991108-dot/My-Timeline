import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { inviteToTimeline, listAccess, revokeAccess, type AccessRow } from '../../services/access';
import type { AccessRole } from '../../types/database';

type Props = NativeStackScreenProps<RootStackParamList, 'SharingAccess'>;

const ROLES: { value: Extract<AccessRole, 'contributor' | 'viewer'>; label: string; description: string }[] = [
  { value: 'viewer', label: 'Viewer', description: 'Can view the timeline, but not add or edit anything.' },
  { value: 'contributor', label: 'Contributor', description: 'Can add new entries to the timeline.' },
];

function statusLabel(row: AccessRow) {
  if (row.status === 'accepted') return 'Active';
  if (row.status === 'revoked') return 'Revoked';
  return 'Pending';
}

export default function SharingAccessScreen({ route }: Props) {
  const { timelineId } = route.params;
  const [access, setAccess] = useState<AccessRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Extract<AccessRole, 'contributor' | 'viewer'>>('viewer');
  const [isInviting, setIsInviting] = useState(false);

  const load = useCallback(() => {
    setIsLoading(true);
    listAccess(timelineId)
      .then(setAccess)
      .finally(() => setIsLoading(false));
  }, [timelineId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function handleInvite() {
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      Alert.alert('Enter an email', 'Type a valid email address to invite.');
      return;
    }
    setIsInviting(true);
    try {
      await inviteToTimeline(timelineId, trimmed, role);
      setEmail('');
      await load();
    } catch (error: any) {
      Alert.alert('Couldn’t send invite', error.message ?? 'Please try again.');
    } finally {
      setIsInviting(false);
    }
  }

  function handleRevoke(row: AccessRow) {
    const name = row.users?.display_name ?? row.invite_email ?? 'this person';
    Alert.alert('Revoke access', `${name} will immediately lose access to this timeline.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke',
        style: 'destructive',
        onPress: async () => {
          await revokeAccess(timelineId, row.id);
          load();
        },
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <View style={styles.inviteCard}>
        <Text style={styles.sectionLabel}>Invite someone</Text>
        <TextInput
          style={styles.input}
          placeholder="Email address"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <View style={styles.roleSelector}>
          {ROLES.map((option) => (
            <Pressable
              key={option.value}
              style={[styles.roleOption, role === option.value && styles.roleOptionSelected]}
              onPress={() => setRole(option.value)}
            >
              <Text style={[styles.roleOptionLabel, role === option.value && styles.roleOptionLabelSelected]}>
                {option.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.roleDescription}>{ROLES.find((r) => r.value === role)?.description}</Text>

        <Pressable style={styles.inviteButton} onPress={handleInvite} disabled={isInviting}>
          {isInviting ? <ActivityIndicator color="#fff" /> : <Text style={styles.inviteButtonText}>Send Invite</Text>}
        </Pressable>
      </View>

      <Text style={styles.sectionLabel}>People with access</Text>
      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={access}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<Text style={styles.emptyText}>Nobody else has access yet.</Text>}
          renderItem={({ item }) => (
            <View style={styles.accessRow}>
              <View style={styles.avatar}>
                <Ionicons name="person" size={18} color="#1a1a2e" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.accessName}>{item.users?.display_name ?? item.invite_email}</Text>
                <Text style={styles.accessMeta}>
                  {item.role === 'contributor' ? 'Contributor' : 'Viewer'} · {statusLabel(item)}
                </Text>
              </View>
              {item.status !== 'revoked' ? (
                <Pressable onPress={() => handleRevoke(item)}>
                  <Ionicons name="close-circle-outline" size={22} color="#c0392b" />
                </Pressable>
              ) : null}
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingHorizontal: 20 },
  inviteCard: { paddingTop: 16, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#888', textTransform: 'uppercase', marginBottom: 10 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 16 },
  roleSelector: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  roleOption: { flex: 1, borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 10, alignItems: 'center' },
  roleOptionSelected: { backgroundColor: '#1a1a2e', borderColor: '#1a1a2e' },
  roleOptionLabel: { fontWeight: '600', color: '#1a1a2e' },
  roleOptionLabelSelected: { color: '#fff' },
  roleDescription: { fontSize: 13, color: '#888', marginBottom: 16 },
  inviteButton: { backgroundColor: '#1a1a2e', borderRadius: 10, padding: 14, alignItems: 'center' },
  inviteButtonText: { color: '#fff', fontWeight: '600' },
  listContent: { paddingBottom: 40, paddingTop: 12 },
  emptyText: { color: '#888', textAlign: 'center', marginTop: 12 },
  accessRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f0f0f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accessName: { fontSize: 15, fontWeight: '600' },
  accessMeta: { fontSize: 13, color: '#888', marginTop: 2 },
});
