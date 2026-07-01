import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import type { MainTabScreenProps } from '../../navigation/types';
import { getSharedWithMe } from '../../services/timelines';
import { acceptInvite, listMyPendingInvites, type AccessRow } from '../../services/access';
import type { Timeline } from '../../types/database';

type Props = MainTabScreenProps<'SharedWithMe'>;

type SharedTimeline = Timeline & { role: string };
type PendingInvite = AccessRow & { timelines: { title: string } | null };

export default function SharedWithMeScreen({ navigation }: Props) {
  const [timelines, setTimelines] = useState<SharedTimeline[]>([]);
  const [pending, setPending] = useState<PendingInvite[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [shared, invites] = await Promise.all([getSharedWithMe(), listMyPendingInvites()]);
    setTimelines(shared);
    setPending(invites);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsLoading(true);
      load().finally(() => setIsLoading(false));
    }, [load])
  );

  async function handleRefresh() {
    setIsRefreshing(true);
    try {
      await load();
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleAccept(invite: PendingInvite) {
    await acceptInvite(invite.id);
    await load();
  }

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Shared with me</Text>

      <FlatList
        data={timelines}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          pending.length > 0 ? (
            <View style={styles.pendingSection}>
              <Text style={styles.sectionLabel}>Pending invites</Text>
              {pending.map((invite) => (
                <View key={invite.id} style={styles.pendingRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.timelineTitle}>{invite.timelines?.title ?? 'A timeline'}</Text>
                    <Text style={styles.roleLabel}>Invited as {invite.role}</Text>
                  </View>
                  <Pressable style={styles.acceptButton} onPress={() => handleAccept(invite)}>
                    <Text style={styles.acceptButtonText}>Accept</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.centered}>
            <Text style={styles.emptyTitle}>No shared timelines yet</Text>
            <Text style={styles.emptySubtitle}>Timelines others invite you to will show up here.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => navigation.navigate('ViewTimeline', { timelineId: item.id, title: item.title })}
          >
            <View style={styles.avatar}>
              <Ionicons name="images-outline" size={22} color="#1a1a2e" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.timelineTitle}>{item.title}</Text>
              <Text style={styles.roleLabel}>{item.role === 'contributor' ? 'Contributor' : 'Viewer'}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#ccc" />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 26, fontWeight: '700', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  listContent: { paddingHorizontal: 20, paddingBottom: 40, flexGrow: 1 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#888', textTransform: 'uppercase', marginBottom: 8 },
  pendingSection: { marginBottom: 20 },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f6f6fa',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  acceptButton: { backgroundColor: '#1a1a2e', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14 },
  acceptButtonText: { color: '#fff', fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f0f0f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  timelineTitle: { fontSize: 16, fontWeight: '600' },
  roleLabel: { fontSize: 13, color: '#888', marginTop: 2 },
  emptyTitle: { fontSize: 18, fontWeight: '600', marginBottom: 6 },
  emptySubtitle: { color: '#777', textAlign: 'center' },
});
