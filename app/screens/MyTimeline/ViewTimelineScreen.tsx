import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getMyRoleForTimeline } from '../../services/access';
import TimelineFeed from '../../components/TimelineFeed';

type Props = NativeStackScreenProps<RootStackParamList, 'ViewTimeline'>;

export default function ViewTimelineScreen({ route, navigation }: Props) {
  const { timelineId, title } = route.params;
  const [canContribute, setCanContribute] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  useEffect(() => {
    getMyRoleForTimeline(timelineId)
      .then((role) => setCanContribute(role === 'contributor'))
      .finally(() => setIsLoading(false));
  }, [timelineId]);

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TimelineFeed
        timelineId={timelineId}
        emptyTitle="Nothing shared yet"
        emptySubtitle={canContribute ? 'Add the first memory to this timeline.' : 'Check back later.'}
        onSelectEntry={(entry) => navigation.navigate('EntryDetail', { entryId: entry.id, timelineId })}
      />

      {canContribute ? (
        <Pressable style={styles.fab} onPress={() => navigation.navigate('AddEntry', { timelineId })}>
          <Ionicons name="add" size={28} color="#fff" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
