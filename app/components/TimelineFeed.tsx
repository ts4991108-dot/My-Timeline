import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { listEntries } from '../services/entries';
import type { EntryWithMedia } from '../types/database';
import MediaThumbnail from './MediaThumbnail';

interface Section {
  year: string;
  entries: EntryWithMedia[];
}

function groupByYear(entries: EntryWithMedia[]): Section[] {
  const byYear = new Map<string, EntryWithMedia[]>();
  for (const entry of entries) {
    const year = entry.entry_date.slice(0, 4);
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year)!.push(entry);
  }
  return Array.from(byYear.entries())
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([year, yearEntries]) => ({ year, entries: yearEntries }));
}

interface Props {
  timelineId: string;
  onSelectEntry: (entry: EntryWithMedia) => void;
  emptyTitle?: string;
  emptySubtitle?: string;
}

export default function TimelineFeed({ timelineId, onSelectEntry, emptyTitle, emptySubtitle }: Props) {
  const [entries, setEntries] = useState<EntryWithMedia[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    const data = await listEntries(timelineId);
    setEntries(data);
  }, [timelineId]);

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

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
      </View>
    );
  }

  const sections = groupByYear(entries);

  if (sections.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyTitle}>{emptyTitle ?? 'Nothing here yet'}</Text>
        <Text style={styles.emptySubtitle}>{emptySubtitle ?? 'Entries will appear here once added.'}</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={sections}
      keyExtractor={(section) => section.year}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
      contentContainerStyle={styles.listContent}
      renderItem={({ item: section }) => (
        <View style={styles.section}>
          <Text style={styles.yearLabel}>{section.year}</Text>
          {section.entries.map((entry) => (
            <Pressable key={entry.id} style={styles.entryRow} onPress={() => onSelectEntry(entry)}>
              <View style={styles.thumbnailSlot}>
                {entry.media.length > 0 ? <MediaThumbnail media={entry.media[0]} size={72} /> : <View style={styles.noMedia} />}
              </View>
              <View style={styles.entryInfo}>
                <Text style={styles.entryDate}>{entry.entry_date}</Text>
                {entry.caption ? (
                  <Text style={styles.entryCaption} numberOfLines={2}>
                    {entry.caption}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '600', marginBottom: 6 },
  emptySubtitle: { color: '#777', textAlign: 'center' },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  section: { marginBottom: 20 },
  yearLabel: { fontSize: 20, fontWeight: '700', marginVertical: 10, color: '#1a1a2e' },
  entryRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  thumbnailSlot: { marginRight: 12 },
  noMedia: { width: 72, height: 72, borderRadius: 10, backgroundColor: '#f0f0f0' },
  entryInfo: { flex: 1 },
  entryDate: { fontSize: 13, color: '#888', marginBottom: 2 },
  entryCaption: { fontSize: 15, color: '#222' },
});
