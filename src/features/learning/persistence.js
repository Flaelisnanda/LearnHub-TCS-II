import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCatalogCourses, plans } from '../catalog/catalogData.js';
import { createLearningRepository } from './learningRepository.js';
import { createRemoteStorage } from './apiStorage.js';

const remoteStorage = createRemoteStorage();
let activeScope = 'default';

export function setStorageScope(scope) {
  activeScope = scope || 'default';
}

function scopedKey(key) {
  return activeScope === 'default' ? key : `${key}:${activeScope}`;
}

export const learningStorage = {
  async getItem(key) {
    const localKey = scopedKey(key);
    try {
      const remoteValue = await remoteStorage.getItem(key);
      AsyncStorage.setItem(localKey, remoteValue).catch(() => {});
      return remoteValue;
    } catch {
      return AsyncStorage.getItem(localKey);
    }
  },
  async setItem(key, value) {
    const localKey = scopedKey(key);
    try {
      await remoteStorage.setItem(key, value);
      AsyncStorage.setItem(localKey, value).catch(() => {});
      return;
    } catch {
      await AsyncStorage.setItem(localKey, value);
    }
  },
};

export const learningRepository = createLearningRepository(learningStorage, getCatalogCourses, plans);
