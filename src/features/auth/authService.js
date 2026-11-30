// Platform adapter for storing authentication tokens securely:
// uses encrypted Keychain/Keystore via expo-secure-store on iOS/Android,
// falling back to AsyncStorage only on platforms without native SecureStore (Web).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createSessionStore } from '../../security/tokenManager.js';

export {
  loginWithBackend,
  logoutFromBackend,
  MIN_PASSWORD_LENGTH,
  registerWithBackend,
  validateEmail,
  validatePasswordStrength,
} from './authClient.js';

const sessionStore = createSessionStore({
  secureStore: SecureStore,
  fallbackStorage: AsyncStorage,
});

export function loadStoredSession() {
  return sessionStore.load();
}

export function saveStoredSession(session) {
  return sessionStore.save(session);
}

export function clearStoredSession() {
  return sessionStore.clear();
}
