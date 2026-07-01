import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { deleteEntry, getEntry } from '../../services/entries';
import { getMyProfile } from '../../services/users';
import { getMyRoleForTimeline } from '../../services/access';
import { getTimelineById } from '../../services/timelines';
import type { EntryWithMedia } from '../../types/database';
import FullMediaView from '../../components/FullMediaView';

type Props = NativeStackScreenProps<RootStackParamList, 'EntryDetail'>;

export default function EntryDetailScreen({ route, navigation }: Props) {
  const { entryId, timelineId } = route.params;
  const [entry, setEntry] = useState<EntryWithMedia | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      setIsLoading(true);

      Promise.all([getEntry(entryId), getMyProfile(), getTimelineById(timelineId), getMyRoleForTimeline(timelineId)])
        .then(([entryData, profile, timeline, role]) => {
          if (!isActive) return;
          setEntry(entryData);
          const isOwner = timeline.owner_id === profile.id;
          const isCreator = entryData.created_by === profile.id;
          setCanManage(isOwner || isCreator || role === 'owner');
        })
        .finally(() => {
          if (isActive) setIsLoading(false);
        });

      return () => {
        isActive = false;
      };
    }, [entryId, timelineId])
  );

  function handleDelete() {
    Alert.alert('Delete entry', 'This removes the entry and its photos/videos for everyone with access.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteEntry(entryId);
          navigation.goBack();
        },
      },
    ]);
  }

  if (isLoading || !entry) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={entry.media}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => <FullMediaView media={item} />}
      />

      <View style={styles.footer}>
        <Text style={styles.date}>{entry.entry_date}</Text>
        {entry.caption ? <Text style={styles.caption}>{entry.caption}</Text> : null}

        {canManage ? (
          <Pressable style={styles.deleteButton} onPress={handleDelete}>
            <Ionicons name="trash-outline" size={18} color="#c0392b" />
            <Text style={styles.deleteButtonText}>Delete Entry</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  footer: { backgroundColor: '#fff', padding: 20 },
  date: { fontSize: 14, color: '#888', marginBottom: 6 },
  caption: { fontSize: 16, color: '#222', marginBottom: 16 },
  deleteButton: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  deleteButtonText: { color: '#c0392b', fontSize: 15, fontWeight: '600' },
});
