import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import type { MainTabScreenProps } from '../../navigation/types';
import { getMyTimeline } from '../../services/timelines';
import type { Timeline } from '../../types/database';
import TimelineFeed from '../../components/TimelineFeed';

type Props = MainTabScreenProps<'MyTimeline'>;

export default function MyTimelineScreen({ navigation }: Props) {
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      setIsLoading(true);
      getMyTimeline()
        .then((data) => {
          if (isActive) setTimeline(data);
        })
        .finally(() => {
          if (isActive) setIsLoading(false);
        });
      return () => {
        isActive = false;
      };
    }, [])
  );

  if (isLoading || !timeline) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{timeline.title}</Text>
        <View style={styles.headerActions}>
          <Pressable
            style={styles.iconButton}
            onPress={() => navigation.navigate('EventView', { timelineId: timeline.id })}
          >
            <Ionicons name="albums-outline" size={22} color="#1a1a2e" />
          </Pressable>
          <Pressable
            style={styles.iconButton}
            onPress={() => navigation.navigate('SharingAccess', { timelineId: timeline.id })}
          >
            <Ionicons name="people-outline" size={22} color="#1a1a2e" />
          </Pressable>
        </View>
      </View>

      <TimelineFeed
        timelineId={timeline.id}
        emptyTitle="Nothing here yet"
        emptySubtitle="Add your first memory to start your timeline."
        onSelectEntry={(entry) =>
          navigation.navigate('EntryDetail', { entryId: entry.id, timelineId: timeline.id })
        }
      />

      <Pressable style={styles.fab} onPress={() => navigation.navigate('AddEntry', { timelineId: timeline.id })}>
        <Ionicons name="add" size={28} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: { fontSize: 26, fontWeight: '700' },
  headerActions: { flexDirection: 'row' },
  iconButton: { padding: 8 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1a1a2e',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
});
