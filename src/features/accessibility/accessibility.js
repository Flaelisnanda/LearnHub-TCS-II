import { AccessibilityInfo, Platform, Vibration } from 'react-native';

export function announce(text) {
  if (Platform.OS === 'ios') {
    AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
  } else if (Platform.OS !== 'web') {
    AccessibilityInfo.announceForAccessibility(text);
  }
}

export function triggerHaptic(type = 'success') {
  if (Platform.OS === 'web') return;
  try {
    if (type === 'error') {
      Vibration.vibrate([0, 30, 40, 30]);
    } else {
      Vibration.vibrate(15);
    }
  } catch {
    // Dispositivos ou simuladores sem motor de vibração ignoram silenciosamente
  }
}
