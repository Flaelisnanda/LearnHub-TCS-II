import { AccessibilityInfo, Platform } from 'react-native';

export function announce(text) {
  if (Platform.OS === 'ios') {
    AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
  } else if (Platform.OS !== 'web') {
    AccessibilityInfo.announceForAccessibility(text);
  }
}
