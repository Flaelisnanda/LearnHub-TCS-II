import React, { useEffect, useMemo, useState } from 'react';
import { NativeModules, Platform, Text, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { HardDrive, Pause, Play, RotateCcw } from 'lucide-react-native';
import { Action } from '../../shared/components/Action.js';
import { styles } from '../../shared/theme/styles.js';
import { resolveBackendMediaUrl } from '../instructor/instructorApi.js';

const BUNDLED_LESSON_VIDEOS = {
  Mobile: require('../../../assets/videos/trilha-mobile.mp4'),
  Backend: require('../../../assets/videos/trilha-backend.mp4'),
  'UI/UX': require('../../../assets/videos/trilha-uiux.mp4'),
};

function resolveStreamUrlForDevice(rawUrl) {
  const resolved = resolveBackendMediaUrl(rawUrl);
  if (!resolved) return '';

  // On physical Android/iOS devices via Expo Go, replace localhost with the
  // Metro bundler's LAN IP so the phone streams directly from the PC's LocalStack S3.
  if (Platform.OS !== 'web' && /\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(resolved)) {
    const scriptUrl = NativeModules?.SourceCode?.scriptURL || '';
    const match = scriptUrl.match(/^https?:\/\/([^/:]+)/i);
    const lanHost = match?.[1];
    if (lanHost && lanHost !== 'localhost' && lanHost !== '127.0.0.1') {
      return resolved.replace(/\/\/(localhost|127\.0\.0\.1)/i, `//${lanHost}`);
    }
  }
  return resolved;
}

export function LessonVideoPlayer({ lesson }) {
  const primaryUrl = useMemo(() => resolveStreamUrlForDevice(lesson?.videoUrl), [lesson?.videoUrl]);
  const bundledFallback =
    BUNDLED_LESSON_VIDEOS[lesson?.trackCategory] || BUNDLED_LESSON_VIDEOS.Mobile;

  const [usingFallback, setUsingFallback] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [statusLabel, setStatusLabel] = useState('Carregando videoaula do LocalStack S3...');

  const activeSource = usingFallback ? bundledFallback : primaryUrl || bundledFallback;

  useEffect(() => {
    setUsingFallback(false);
    setIsPlaying(true);
    setStatusLabel('Carregando videoaula do LocalStack S3...');
  }, [lesson?.id, primaryUrl]);

  const player = useVideoPlayer(activeSource, instance => {
    instance.loop = false;
    instance.play();
  });

  useEffect(() => {
    const playingSub = player.addListener('playingChange', ({ isPlaying: nextPlaying }) => {
      setIsPlaying(nextPlaying);
    });
    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') {
        setStatusLabel(
          usingFallback
            ? 'Videoaula LearnHub (Modo Offline)'
            : 'Videoaula LearnHub via LocalStack S3',
        );
      } else if (status === 'loading') {
        setStatusLabel('Carregando videoaula HD...');
      } else if (status === 'error') {
        if (!usingFallback) {
          setUsingFallback(true);
          setStatusLabel('Alternando para videoaula local do LearnHub...');
        } else {
          setStatusLabel('Não foi possível reproduzir o vídeo neste dispositivo.');
        }
      }
    });

    return () => {
      playingSub?.remove?.();
      statusSub?.remove?.();
    };
  }, [player, usingFallback]);

  const togglePlay = () => {
    if (isPlaying) {
      player.pause();
    } else {
      player.play();
    }
  };

  const replay = () => {
    player.currentTime = 0;
    player.play();
  };

  return (
    <View style={{ backgroundColor: '#020617', paddingBottom: 16 }}>
      <View
        style={{
          width: '100%',
          maxWidth: 860,
          alignSelf: 'center',
          aspectRatio: 16 / 9,
          backgroundColor: '#000000',
          overflow: 'hidden',
        }}
      >
        <VideoView
          player={player}
          style={{ width: '100%', height: '100%' }}
          contentFit="contain"
          nativeControls
          allowsFullscreen
          allowsPictureInPicture
        />
      </View>

      <View
        style={{
          width: '100%',
          maxWidth: 860,
          alignSelf: 'center',
          paddingHorizontal: 16,
          paddingTop: 14,
          gap: 10,
        }}
      >
        <Text accessibilityRole="header" style={[styles.videoPlayerStatus, { textAlign: 'left', fontSize: 16 }]}>
          {lesson.title}
        </Text>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <Action
            style={[styles.primaryButton, { paddingVertical: 9, paddingHorizontal: 14 }]}
            onPress={togglePlay}
            accessibilityLabel={isPlaying ? 'Pausar vídeo da aula' : 'Reproduzir vídeo da aula'}
          >
            {isPlaying ? (
              <Pause accessible={false} importantForAccessibility="no" size={15} color="#FFF" />
            ) : (
              <Play accessible={false} importantForAccessibility="no" size={15} color="#FFF" />
            )}
            <Text style={[styles.primaryButtonText, { fontSize: 14 }]}>
              {isPlaying ? 'Pausar' : 'Reproduzir'}
            </Text>
          </Action>

          <Action
            style={[
              styles.outlineButton,
              { backgroundColor: '#1E293B', borderColor: '#334155', paddingVertical: 9, paddingHorizontal: 12 },
            ]}
            onPress={replay}
            accessibilityLabel="Reiniciar vídeo do começo"
          >
            <View style={styles.inlineRow}>
              <RotateCcw accessible={false} importantForAccessibility="no" size={14} color="#E2E8F0" />
              <Text style={[styles.outlineButtonText, { color: '#E2E8F0', fontSize: 13 }]}>Reiniciar</Text>
            </View>
          </Action>

          <View style={[styles.inlineRow, { flex: 1, minWidth: 180 }]}>
            <HardDrive accessible={false} importantForAccessibility="no" size={14} color="#5EEAD4" />
            <Text style={{ color: '#94A3B8', fontSize: 12, flexShrink: 1 }} numberOfLines={1}>
              {statusLabel} {lesson.s3Uri && !usingFallback ? `• ${lesson.s3Uri}` : ''}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
