import React, { useContext, useState } from 'react';
import { TouchableOpacity } from 'react-native';
import { LearningContext } from '../../features/learning/LearningProvider.js';
import { styles } from '../theme/styles.js';

export function Action({ style, children, onFocus, onBlur, ...props }) {
  const [focused, setFocused] = useState(false);
  const learning = useContext(LearningContext);
  const disabled = props.disabled || learning?.busy;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.7}
      {...props}
      disabled={disabled}
      accessibilityState={{ ...props.accessibilityState, disabled: Boolean(disabled) }}
      onFocus={event => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={event => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={[style, styles.touchTarget, focused && styles.focusRing, disabled && styles.disabledControl]}
    >
      {children}
    </TouchableOpacity>
  );
}
