import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { getSignedMediaUrl } from '../services/media';
import type { Media } from '../types/database';

const { width } = Dimensions.get('window');

function VideoItem({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return <VideoView player={player} style={styles.media} nativeControls contentFit="contain" />;
}

interface Props {
  media: Media;
}

export default function FullMediaView({ media }: Props) {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    getSignedMediaUrl(media.storage_path).then((url) => {
      if (isMounted) setUri(url);
    });
    return () => {
      isMounted = false;
    };
  }, [media.id]);

  if (!uri) {
    return (
      <View style={[styles.media, styles.loading]}>
        <ActivityIndicator />
      </View>
    );
  }

  if (media.media_type === 'video') {
    return <VideoItem uri={uri} />;
  }

  return <Image source={{ uri }} style={styles.media} contentFit="contain" />;
}

const styles = StyleSheet.create({
  media: { width, height: width },
  loading: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f0f0' },
});
