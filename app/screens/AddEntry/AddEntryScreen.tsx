import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { createEntry, deleteEntry } from '../../services/entries';
import { deleteMedia, uploadMedia } from '../../services/media';
import type { Media, MediaType } from '../../types/database';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEntry'>;

interface PickedAsset {
  uri: string;
  mediaType: MediaType;
  durationSeconds?: number;
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default function AddEntryScreen({ route, navigation }: Props) {
  const { timelineId, eventId } = route.params;
  const [assets, setAssets] = useState<PickedAsset[]>([]);
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [caption, setCaption] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  async function pickFromLibrary() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to add media.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      quality: 0.8,
      videoMaxDuration: 60,
    });
    if (result.canceled) return;
    addPickedAssets(result.assets);
  }

  async function takePhotoOrVideo() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow camera access to add media.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images', 'videos'], quality: 0.8 });
    if (result.canceled) return;
    addPickedAssets(result.assets);
  }

  function addPickedAssets(pickerAssets: ImagePicker.ImagePickerAsset[]) {
    const picked: PickedAsset[] = pickerAssets.map((asset) => ({
      uri: asset.uri,
      mediaType: asset.type === 'video' ? 'video' : 'photo',
      durationSeconds: asset.duration ? Math.round(asset.duration / 1000) : undefined,
    }));
    setAssets((prev) => [...prev, ...picked]);
  }

  function removeAsset(index: number) {
    setAssets((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave() {
    if (assets.length === 0) {
      Alert.alert('Add a photo or video', 'Pick at least one photo or video for this entry.');
      return;
    }
    setIsSaving(true);
    let createdEntryId: string | null = null;
    const uploaded: Media[] = [];
    try {
      const entry = await createEntry({
        timelineId,
        entryDate: formatDate(date),
        caption: caption.trim() || undefined,
        eventId,
      });
      createdEntryId = entry.id;

      for (const asset of assets) {
        const media = await uploadMedia({
          timelineId,
          entryId: entry.id,
          localUri: asset.uri,
          mediaType: asset.mediaType,
          durationSeconds: asset.durationSeconds,
        });
        uploaded.push(media);
      }

      navigation.goBack();
    } catch (error: any) {
      // Best-effort cleanup so a failed upload doesn't leave an orphaned
      // entry or storage object behind.
      await Promise.all(uploaded.map((media) => deleteMedia(media).catch(() => {})));
      if (createdEntryId) {
        deleteEntry(createdEntryId).catch(() => {});
      }
      Alert.alert('Couldn’t save entry', error.message ?? 'Please try again.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>Photos & Videos</Text>
      <View style={styles.assetGrid}>
        {assets.map((asset, index) => (
          <View key={`${asset.uri}-${index}`} style={styles.assetThumb}>
            <Image source={{ uri: asset.uri }} style={styles.assetImage} contentFit="cover" />
            {asset.mediaType === 'video' ? (
              <View style={styles.videoBadge}>
                <Ionicons name="play" size={12} color="#fff" />
              </View>
            ) : null}
            <Pressable style={styles.removeBadge} onPress={() => removeAsset(index)}>
              <Ionicons name="close" size={14} color="#fff" />
            </Pressable>
          </View>
        ))}
        <Pressable style={styles.addTile} onPress={pickFromLibrary}>
          <Ionicons name="images-outline" size={22} color="#1a1a2e" />
          <Text style={styles.addTileLabel}>Library</Text>
        </Pressable>
        <Pressable style={styles.addTile} onPress={takePhotoOrVideo}>
          <Ionicons name="camera-outline" size={22} color="#1a1a2e" />
          <Text style={styles.addTileLabel}>Camera</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Date</Text>
      <Pressable style={styles.dateButton} onPress={() => setShowDatePicker(true)}>
        <Text style={styles.dateButtonText}>{formatDate(date)}</Text>
        <Ionicons name="calendar-outline" size={18} color="#1a1a2e" />
      </Pressable>
      {showDatePicker ? (
        <DateTimePicker
          value={date}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          maximumDate={new Date()}
          onChange={(_event, selected) => {
            setShowDatePicker(Platform.OS === 'ios');
            if (selected) setDate(selected);
          }}
        />
      ) : null}

      <Text style={styles.label}>Caption</Text>
      <TextInput
        style={styles.captionInput}
        placeholder="Add a caption (optional)"
        multiline
        value={caption}
        onChangeText={setCaption}
      />

      <Pressable style={styles.saveButton} onPress={handleSave} disabled={isSaving}>
        {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Save Entry</Text>}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 20, paddingBottom: 60 },
  label: { fontSize: 13, fontWeight: '700', color: '#888', textTransform: 'uppercase', marginBottom: 8, marginTop: 20 },
  assetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  assetThumb: { width: 84, height: 84, borderRadius: 10, overflow: 'hidden', backgroundColor: '#eee' },
  assetImage: { width: '100%', height: '100%' },
  videoBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10,
    padding: 3,
  },
  removeBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10,
    padding: 3,
  },
  addTile: {
    width: 84,
    height: 84,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ddd',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTileLabel: { fontSize: 11, color: '#1a1a2e', marginTop: 4 },
  dateButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 14,
  },
  dateButtonText: { fontSize: 16 },
  captionInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 14,
    minHeight: 80,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: '#1a1a2e',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 32,
  },
  saveButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
