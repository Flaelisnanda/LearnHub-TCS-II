import React from 'react';

export const StyleSheet = { create: s => s };
export const Platform = { OS: 'web' };
export const NativeModules = {};
export const Share = { share: async () => ({ action: 'sharedAction' }) };
export const Linking = { openURL: async () => true };
export const Vibration = { vibrate: () => {} };
export const Modal = ({ visible, children }) =>
  visible ? React.createElement('div', { 'data-modal': 'true' }, children) : null;
export const AccessibilityInfo = {
  announceForAccessibility: () => {},
  announceForAccessibilityWithOptions: () => {},
  setAccessibilityFocus: () => {},
  isReduceMotionEnabled: async () => false,
  addEventListener: () => ({ remove: () => {} }),
};
export const useWindowDimensions = () => ({ width: 1024, height: 768 });

export const View = ({ children, accessibilityLabel, accessibilityRole, ...rest }) =>
  React.createElement(
    'div',
    { 'aria-label': accessibilityLabel, role: accessibilityRole, 'data-testid': rest.testID },
    children,
  );

export const ScrollView = View;

export const Animated = {
  Value: class AnimatedValue {
    constructor(v) {
      this._value = v;
    }
    setValue(v) {
      this._value = v;
    }
  },
  timing: () => ({ start: cb => cb?.(), stop: () => {} }),
  spring: () => ({ start: cb => cb?.(), stop: () => {} }),
  sequence: () => ({ start: () => {}, stop: () => {} }),
  loop: () => ({ start: () => {}, stop: () => {} }),
  View,
};

export const PanResponder = {
  create: config => ({
    panHandlers: {},
    _config: config,
  }),
};

export const Text = ({ children, accessibilityRole }) =>
  React.createElement(accessibilityRole === 'header' ? 'h2' : 'span', null, children);

export const Image = ({ accessibilityLabel, source }) =>
  React.createElement('img', { alt: accessibilityLabel || '', src: source?.uri || '' });

export const TouchableOpacity = ({ children, disabled, accessibilityLabel, accessibilityState, onPress }) =>
  React.createElement(
    'button',
    {
      disabled: Boolean(disabled),
      'aria-label': accessibilityLabel,
      'aria-selected': accessibilityState?.selected,
      'aria-disabled': accessibilityState?.disabled,
      'data-has-press': typeof onPress === 'function',
    },
    children,
  );
