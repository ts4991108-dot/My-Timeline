import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { getSignedMediaUrl } from '../services/media';
import type { Media } from '../types/database';

interface Props {
  media: Media;
  size?: number;
}

export default function MediaThumbnail({ media, size = 96 }: Props) {
  const [uri, setUri] = useState<string | null>(null);

  // Video thumbnails need a generated still frame (see README "what's not
  // built yet") — without `thumbnail_path`, rendering the raw video file
  // through an <Image> just produces a broken image, so fall back to an icon.
  const imagePath = media.thumbnail_path ?? (media.media_type === 'photo' ? media.storage_path : null);

  useEffect(() => {
    if (!imagePath) {
      setUri(null);
      return;
    }
    let isMounted = true;
    getSignedMediaUrl(imagePath)
      .then((url) => {
        if (isMounted) setUri(url);
      })
      .catch(() => {
        if (isMounted) setUri(null);
      });
    return () => {
      isMounted = false;
    };
  }, [imagePath]);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {uri ? (
        <Image source={{ uri }} style={styles.image} contentFit="cover" />
      ) : (
        <View style={[styles.placeholder, styles.placeholderCentered]}>
          {media.media_type === 'video' ? <Ionicons name="videocam" size={22} color="#999" /> : null}
        </View>
      )}
      {media.media_type === 'video' ? (
        <View style={styles.videoBadge}>
          <Ionicons name="play" size={14} color="#fff" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#eee',
  },
  image: { width: '100%', height: '100%' },
  placeholder: { flex: 1, backgroundColor: '#e0e0e0' },
  placeholderCentered: { alignItems: 'center', justifyContent: 'center' },
  videoBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 12,
    padding: 4,
  },
});
