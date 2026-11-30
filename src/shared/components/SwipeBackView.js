import React, { useMemo, useRef } from 'react';
import { Animated, PanResponder, Platform, useWindowDimensions } from 'react-native';

/**
 * Enables intuitive left-to-right horizontal swipe-to-go-back across the entire
 * screen on Android, iOS, and touch-enabled Web without blocking vertical ScrollView.
 */
export function SwipeBackView({ enabled = true, onBack, style, children }) {
  const { width } = useWindowDimensions();
  const translateX = useRef(new Animated.Value(0)).current;
  const useNativeDriver = Platform.OS !== 'web';

  const stateRef = useRef({ enabled, onBack, width });
  stateRef.current = { enabled, onBack, width };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_evt, gesture) => {
          const { enabled: canSwipe, onBack: callback } = stateRef.current;
          if (!canSwipe || typeof callback !== 'function') return false;
          return gesture.dx > 20 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.6;
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_evt, gesture) => {
          if (gesture.dx > 0) {
            translateX.setValue(gesture.dx);
          }
        },
        onPanResponderRelease: (_evt, gesture) => {
          const { onBack: callback, width: screenWidth } = stateRef.current;
          const shouldGoBack =
            gesture.dx > Math.min(90, screenWidth * 0.22) || (gesture.dx > 42 && gesture.vx > 0.35);

          if (shouldGoBack && typeof callback === 'function') {
            Animated.timing(translateX, {
              toValue: Math.min(screenWidth * 0.35, 160),
              duration: 120,
              useNativeDriver,
            }).start(() => {
              translateX.setValue(0);
              callback();
            });
            return;
          }

          Animated.spring(translateX, {
            toValue: 0,
            bounciness: 0,
            speed: 24,
            useNativeDriver,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateX, {
            toValue: 0,
            bounciness: 0,
            speed: 24,
            useNativeDriver,
          }).start();
        },
      }),
    [translateX, useNativeDriver],
  );

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[{ flex: 1 }, style, { transform: [{ translateX }] }]}
    >
      {children}
    </Animated.View>
  );
}
