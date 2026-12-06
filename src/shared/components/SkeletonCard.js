import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Text, View } from 'react-native';
import { styles } from '../theme/styles.js';

export function SkeletonCard({ lines = 3 }) {
  const pulse = useRef(new Animated.Value(0.68)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then(enabled => {
        if (active) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', enabled => {
      if (active) setReduceMotion(Boolean(enabled));
    });

    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      pulse.setValue(0.72);
      return undefined;
    }

    const useNativeDriver = Platform.OS !== 'web';
    pulse.setValue(0.45);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.92, duration: 750, useNativeDriver }),
        Animated.timing(pulse, { toValue: 0.45, duration: 750, useNativeDriver }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  const widths = ['88%', '100%', '68%', '76%'];

  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.skeletonCard, { opacity: pulse }]}
    >
      <View style={styles.skeletonPill} />
      {Array.from({ length: lines }).map((_, idx) => (
        <View
          key={idx}
          style={[
            idx === 0 ? styles.skeletonTitleLine : styles.skeletonBodyLine,
            { width: widths[idx % widths.length] },
          ]}
        />
      ))}
    </Animated.View>
  );
}

export function SkeletonBootScreen({ title = 'LearnHub', message = 'Carregando...', children }) {
  return (
    <View style={[styles.pageInner, { paddingTop: 40 }]}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text accessibilityLiveRegion="polite" style={styles.description}>
        {message}
      </Text>
      <View style={styles.skeletonBootGrid}>
        <SkeletonCard lines={3} />
        <SkeletonCard lines={3} />
      </View>
      {children}
    </View>
  );
}
