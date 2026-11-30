import React from 'react';
import { Text, View } from 'react-native';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react-native';
import { COLORS, styles } from '../theme/styles.js';

const VARIANT_CONFIG = {
  error: {
    Icon: AlertCircle,
    iconColor: COLORS.errorText,
    containerStyle: styles.alertErrorBox,
    textStyle: styles.alertErrorText,
  },
  success: {
    Icon: CheckCircle2,
    iconColor: COLORS.successText,
    containerStyle: styles.alertSuccessBox,
    textStyle: styles.alertSuccessText,
  },
  warning: {
    Icon: Info,
    iconColor: '#78350F',
    containerStyle: styles.alertWarningBox,
    textStyle: styles.alertWarningText,
  },
  info: {
    Icon: Info,
    iconColor: COLORS.primaryDark,
    containerStyle: styles.alertInfoBox,
    textStyle: styles.alertInfoText,
  },
};

export function StatusBanner({ variant = 'info', message, liveRegion = 'polite', style }) {
  if (!message) return null;
  const config = VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;
  const { Icon } = config;

  return (
    <View accessibilityRole="alert" style={[styles.alertBannerBase, config.containerStyle, style]}>
      <Icon accessible={false} importantForAccessibility="no" size={18} color={config.iconColor} />
      <Text accessibilityLiveRegion={liveRegion} style={[styles.alertBannerTextBase, config.textStyle]}>
        {message}
      </Text>
    </View>
  );
}
