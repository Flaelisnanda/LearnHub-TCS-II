import { NativeModules, Platform } from 'react-native';
import { resolveBackendMediaUrl } from '../features/instructor/instructorApi.js';

/**
 * Resolves a backend media URL (`/api/media/...`) so that physical iOS/Android
 * devices running Expo Go automatically target the PC's LAN IP from Metro
 * instead of unreachable `localhost`.
 */
export function resolveDeviceMediaUrl(rawUrl, envSource = process.env) {
  const resolved = resolveBackendMediaUrl(rawUrl, envSource);
  if (!resolved) return '';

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
