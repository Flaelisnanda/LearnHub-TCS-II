import { Platform, Share } from 'react-native';
import { buildProgressSummary, SHARE_OUTCOME, shareProgressCore } from './shareProgressCore.js';

export { buildProgressSummary, SHARE_OUTCOME };

export function shareProgress(message, deps = {}) {
  return shareProgressCore(message, {
    platformOS: Platform.OS,
    share: Share,
    ...deps,
  });
}
