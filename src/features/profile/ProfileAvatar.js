import React, { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { styles } from '../../shared/theme/styles.js';
import { useProfile } from '../learning/LearningProvider.js';

export function ProfileAvatar({ size = 42, label }) {
  const { profile, initials } = useProfile();
  const [broken, setBroken] = useState(false);
  const dimension = { width: size, height: size, borderRadius: size / 2 };
  const showPhoto = Boolean(profile.avatarUri) && !broken;

  useEffect(() => {
    setBroken(false);
  }, [profile.avatarUri]);

  if (showPhoto) {
    return (
      <Image
        accessible
        accessibilityLabel={label || 'Foto de perfil do aluno'}
        accessibilityIgnoresInvertColors
        onError={() => setBroken(true)}
        source={{ uri: profile.avatarUri }}
        style={[styles.avatarImage, dimension]}
      />
    );
  }

  return (
    <View accessible accessibilityLabel={label || 'Perfil sem foto'} style={[styles.avatarFallback, dimension]}>
      <Text style={[styles.avatarInitials, { fontSize: Math.round(size / 2.6) }]}>{initials}</Text>
    </View>
  );
}
