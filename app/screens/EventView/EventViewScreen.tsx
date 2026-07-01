import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { createEvent, getEvent, listEvents } from '../../services/events';
import { listEntriesForEvent } from '../../services/entries';
import type { EntryWithMedia, TimelineEvent } from '../../types/database';
import MediaThumbnail from '../../components/MediaThumbnail';

type Props = NativeStackScreenProps<RootStackParamList, 'EventView'>;

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default function EventViewScreen({ route, navigation }: Props) {
  const { timelineId, eventId } = route.params;

  if (eventId) {
    return <EventDetail timelineId={timelineId} eventId={eventId} navigation={navigation} />;
  }
  return <EventList timelineId={timelineId} navigation={navigation} />;
}

function EventDetail({
  timelineId,
  eventId,
  navigation,
}: {
  timelineId: string;
  eventId: string;
  navigation: Props['navigation'];
}) {
  const [event, setEvent] = useState<TimelineEvent | null>(null);
  const [entries, setEntries] = useState<EntryWithMedia[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      Promise.all([getEvent(eventId), listEntriesForEvent(eventId)])
        .then(([eventData, entryData]) => {
          if (!isActive) return;
          setEvent(eventData);
          setEntries(entryData);
          navigation.setOptions({ title: eventData.title });
        })
        .finally(() => {
          if (isActive) setIsLoading(false);
        });
      return () => {
        isActive = false;
      };
    }, [eventId])
  );

  if (isLoading || !event) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.eventHeader}>
        <Text style={styles.eventTitle}>{event.title}</Text>
        <Text style={styles.eventDates}>
          {event.start_date} – {event.end_date}
        </Text>
      </View>
      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.centered}>
            <Text style={styles.emptyTitle}>No entries in this event yet</Text>
            <Text style={styles.emptySubtitle}>Add an entry and assign it to this event.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.entryRow}
            onPress={() => navigation.navigate('EntryDetail', { entryId: item.id, timelineId })}
          >
            {item.media.length > 0 ? (
              <MediaThumbnail media={item.media[0]} size={64} />
            ) : (
              <View style={styles.noMedia} />
            )}
            <View style={styles.entryInfo}>
              <Text style={styles.eventRowDates}>{item.entry_date}</Text>
              {item.caption ? <Text numberOfLines={2}>{item.caption}</Text> : null}
            </View>
          </Pressable>
        )}
      />
      <Pressable
        style={styles.fab}
        onPress={() => navigation.navigate('AddEntry', { timelineId, eventId })}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </Pressable>
    </View>
  );
}

function EventList({ timelineId, navigation }: { timelineId: string; navigation: Props['navigation'] }) {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(() => {
    setIsLoading(true);
    listEvents(timelineId)
      .then(setEvents)
      .finally(() => setIsLoading(false));
  }, [timelineId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <View style={styles.container}>
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator />
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={styles.emptyTitle}>No events yet</Text>
              <Text style={styles.emptySubtitle}>Group entries into a trip or milestone.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.eventRow}
              onPress={() => navigation.push('EventView', { timelineId, eventId: item.id })}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.eventRowTitle}>{item.title}</Text>
                <Text style={styles.eventRowDates}>
                  {item.start_date} – {item.end_date}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#ccc" />
            </Pressable>
          )}
        />
      )}

      {showForm ? (
        <NewEventForm
          timelineId={timelineId}
          onCancel={() => setShowForm(false)}
          onCreated={(event) => {
            setShowForm(false);
            navigation.push('EventView', { timelineId, eventId: event.id });
          }}
        />
      ) : (
        <Pressable style={styles.fab} onPress={() => setShowForm(true)}>
          <Ionicons name="add" size={28} color="#fff" />
        </Pressable>
      )}
    </View>
  );
}

function NewEventForm({
  timelineId,
  onCancel,
  onCreated,
}: {
  timelineId: string;
  onCancel: () => void;
  onCreated: (event: TimelineEvent) => void;
}) {
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date());
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleCreate() {
    if (!title.trim()) {
      Alert.alert('Add a title', 'Give this event a name, e.g. "Trip to Japan".');
      return;
    }
    if (endDate < startDate) {
      Alert.alert('Check your dates', 'End date must be on or after the start date.');
      return;
    }
    setIsSaving(true);
    try {
      const event = await createEvent({
        timelineId,
        title: title.trim(),
        startDate: formatDate(startDate),
        endDate: formatDate(endDate),
      });
      onCreated(event);
    } catch (error: any) {
      Alert.alert('Couldn’t create event', error.message ?? 'Please try again.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <View style={styles.formOverlay}>
      <Text style={styles.formTitle}>New Event</Text>
      <TextInput style={styles.input} placeholder="e.g. Trip to Japan" value={title} onChangeText={setTitle} />

      <Pressable style={styles.dateButton} onPress={() => setShowStartPicker(true)}>
        <Text>Start: {formatDate(startDate)}</Text>
      </Pressable>
      {showStartPicker ? (
        <DateTimePicker
          value={startDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(_e, selected) => {
            setShowStartPicker(Platform.OS === 'ios');
            if (selected) setStartDate(selected);
          }}
        />
      ) : null}

      <Pressable style={styles.dateButton} onPress={() => setShowEndPicker(true)}>
        <Text>End: {formatDate(endDate)}</Text>
      </Pressable>
      {showEndPicker ? (
        <DateTimePicker
          value={endDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(_e, selected) => {
            setShowEndPicker(Platform.OS === 'ios');
            if (selected) setEndDate(selected);
          }}
        />
      ) : null}

      <View style={styles.formActions}>
        <Pressable style={styles.cancelButton} onPress={onCancel}>
          <Text>Cancel</Text>
        </Pressable>
        <Pressable style={styles.saveButton} onPress={handleCreate} disabled={isSaving}>
          {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Create</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  listContent: { paddingHorizontal: 20, paddingTop: 12, flexGrow: 1 },
  eventHeader: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 },
  eventTitle: { fontSize: 22, fontWeight: '700' },
  eventDates: { fontSize: 14, color: '#888', marginTop: 4 },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  eventRowTitle: { fontSize: 16, fontWeight: '600' },
  eventRowDates: { fontSize: 13, color: '#888', marginTop: 2 },
  entryRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 },
  entryInfo: { flex: 1 },
  noMedia: { width: 64, height: 64, borderRadius: 10, backgroundColor: '#f0f0f0' },
  emptyTitle: { fontSize: 18, fontWeight: '600', marginBottom: 6 },
  emptySubtitle: { color: '#777', textAlign: 'center' },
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
    elevation: 4,
  },
  formOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#fff',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -3 },
  },
  formTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 12, marginBottom: 10, fontSize: 16 },
  dateButton: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 12, marginBottom: 10 },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  cancelButton: { paddingVertical: 12, paddingHorizontal: 16 },
  saveButton: { backgroundColor: '#1a1a2e', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 20 },
  saveButtonText: { color: '#fff', fontWeight: '600' },
});
